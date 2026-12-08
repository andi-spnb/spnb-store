"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

// Sumber sesi di klien (perbaikan bug 7 Des 2026: "sudah login tetapi diminta
// login lagi"). Sebelumnya setiap komponen memanggil `authClient.useSession()`
// sendiri-sendiri sehingga satu muat halaman menembak beberapa permintaan, dan
// bila salah satunya dibalas 429/5xx komponen itu menyimpulkan "tamu".
//
// Sekarang: satu permintaan sesi per muat halaman (di-cache 60 detik, permintaan
// yang berjalan digabung), hasil lama dipertahankan bila permintaan gagal, dan
// kegagalan tidak pernah menurunkan pengguna yang sudah masuk menjadi tamu.

export type SessionUser = { id: string; name: string; email: string; role?: string };

const TTL_MS = 60_000;
const RETRY_DELAYS = [400, 900, 1800];

let cache: { user: SessionUser | null; at: number } | null = null;
let inflight: Promise<SessionUser | null> | null = null;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type ApiPayload = { user?: SessionUser | null; session?: { user?: SessionUser | null } | null };

function parseUser(payload: unknown): SessionUser | null {
  const data = payload as ApiPayload | null;
  const user = data?.user ?? data?.session?.user ?? null;
  if (!user || typeof user.id !== "string") return null;
  return user;
}

/** Ambil sesi terbaru dari server; aman dipanggil berkali-kali sekaligus. */
export function loadSession(): Promise<SessionUser | null> {
  if (cache && Date.now() - cache.at < TTL_MS) return Promise.resolve(cache.user);
  if (inflight) return inflight;

  inflight = (async () => {
    for (let attempt = 0; attempt <= RETRY_DELAYS.length; attempt++) {
      try {
        const res = await fetch("/api/auth/get-session", {
          cache: "no-store",
          headers: { accept: "application/json" },
        });

        if (res.ok) {
          const user = parseUser(await res.json().catch(() => null));
          cache = { user, at: Date.now() };
          return user;
        }

        // 429/5xx: pertahankan hasil terakhir yang diketahui.
        if (cache) return cache.user;
        if (attempt < RETRY_DELAYS.length) await sleep(RETRY_DELAYS[attempt]);
        else if (res.status === 401) return null;
      } catch {
        if (cache) return cache.user;
        if (attempt < RETRY_DELAYS.length) await sleep(RETRY_DELAYS[attempt]);
      }
    }
    return cache ? cache.user : null;
  })().finally(() => {
    inflight = null;
  });

  return inflight;
}

/** Lupakan cache; dipakai setelah masuk, keluar, atau verifikasi email. */
export function refreshSession() {
  cache = null;
  if (typeof window !== "undefined") window.dispatchEvent(new Event("spnb:session"));
}

type SessionState = { user: SessionUser | null; resolved: boolean; refresh: () => void };

const SessionContext = createContext<SessionState>({ user: null, resolved: false, refresh: refreshSession });

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(() => cache?.user ?? null);
  const [resolved, setResolved] = useState(() => Boolean(cache));
  const alive = useRef(true);

  const run = useCallback(async (force: boolean) => {
    if (force) cache = null;
    const next = await loadSession();
    if (!alive.current) return;
    setUser(next);
    setResolved(true);
  }, []);

  useEffect(() => {
    alive.current = true;
    void run(false);

    const onRefresh = () => void run(true);
    const onVisible = () => {
      // Kembali ke tab: segarkan bila cache sudah kedaluwarsa.
      if (!cache || Date.now() - cache.at >= TTL_MS) void run(false);
    };

    window.addEventListener("spnb:session", onRefresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive.current = false;
      window.removeEventListener("spnb:session", onRefresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [run]);

  return (
    <SessionContext.Provider value={{ user, resolved, refresh: refreshSession }}>{children}</SessionContext.Provider>
  );
}

/** Sesi untuk tampilan klien. `resolved` false berarti belum diketahui. */
export function useSession() {
  return useContext(SessionContext);
}
