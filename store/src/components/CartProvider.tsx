"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

// Keranjang dua sumber: tamu memakai localStorage, pengguna masuk memakai
// keranjang server (FR-CART). Sumber ditentukan oleh jawaban `/api/cart`, bukan
// oleh pembacaan sesi di klien: endpoint server adalah sumber kebenaran dan
// tidak terkena batas laju sesi. Ini memperbaiki bug 7 Des 2026 ketika
// pengguna yang sudah masuk tetap diminta login di halaman checkout.

export type CartLine = {
  key: string;
  itemId?: string;
  qty: number;
  title: string;
  slug: string;
  variantLabel: string;
  price: number;
  stock: number;
  maxQty: number;
};

type LocalMap = Record<string, number>;
const STORAGE_KEY = "spnb-cart-v1";

type ActionResult = { ok: boolean; error?: string };
type Source = "unknown" | "guest" | "server";

const CartContext = createContext<{
  lines: CartLine[];
  count: number;
  subtotal: number;
  source: Source;
  loading: boolean;
  add: (key: string, qty: number) => Promise<ActionResult>;
  setQty: (key: string, qty: number) => Promise<void>;
  remove: (key: string) => Promise<void>;
  clear: () => Promise<void>;
} | null>(null);

function readLocal(): LocalMap {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as LocalMap;
  } catch {
    return {};
  }
}

function writeLocal(map: LocalMap) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
}

type LookupEntry = { id: string; title: string; slug: string; label: string; price: number; stock: number; maxQty: number };
let lookupCache: Map<string, LookupEntry> | null = null;

/** Peta varian terbit dari server, untuk menampilkan keranjang tamu. */
async function loadLookup(): Promise<Map<string, LookupEntry>> {
  if (lookupCache) return lookupCache;
  try {
    const res = await fetch("/api/variants/lookup", { cache: "no-store" });
    const data = (await res.json()) as { variants: LookupEntry[] };
    lookupCache = new Map(data.variants.map((v) => [v.id, v]));
  } catch {
    lookupCache = new Map();
  }
  return lookupCache;
}

/** Baris tampilan keranjang tamu dari peta varian server. */
function linesFromLocal(map: LocalMap, lookup: Map<string, LookupEntry>): CartLine[] {
  return Object.entries(map)
    .filter(([, qty]) => qty > 0)
    .flatMap(([key, qty]) => {
      const found = lookup.get(key);
      if (!found) return [];
      return [
        {
          key,
          qty,
          title: found.title,
          slug: found.slug,
          variantLabel: found.label,
          price: found.price,
          stock: found.stock,
          maxQty: Math.max(1, Math.min(found.maxQty, Math.max(1, found.stock))),
        },
      ];
    });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type CartPayload = { lines?: CartLine[]; error?: string };

async function readServerCart(): Promise<{ status: number; lines: CartLine[] }> {
  const res = await fetch("/api/cart", { cache: "no-store" });
  if (!res.ok) return { status: res.status, lines: [] };
  const data = (await res.json().catch(() => ({}))) as CartPayload;
  return { status: res.status, lines: data.lines ?? [] };
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [source, setSource] = useState<Source>("unknown");
  const [loading, setLoading] = useState(true);
  const sourceRef = useRef<Source>("unknown");
  const alive = useRef(true);

  const applySource = useCallback((next: Source) => {
    sourceRef.current = next;
    setSource(next);
  }, []);

  const refreshServer = useCallback(async () => {
    const { status, lines: serverLines } = await readServerCart();
    if (status === 200) {
      applySource("server");
      if (alive.current) setLines(serverLines);
      return true;
    }
    if (status === 401) applySource("guest");
    return false;
  }, [applySource]);

  // Tentukan sumber keranjang sekali per muat halaman.
  useEffect(() => {
    alive.current = true;
    let cancelled = false;

    void (async () => {
      let lastStatus = 0;
      for (let attempt = 0; attempt < 3; attempt++) {
        const { status, lines: serverLines } = await readServerCart();
        lastStatus = status;

        if (status === 200) {
          // Gabungkan keranjang tamu ke server bila ada.
          const local = readLocal();
          const items = Object.entries(local)
            .filter(([, qty]) => qty > 0)
            .map(([key, qty]) => ({ key, qty }));

          let merged = serverLines;
          if (items.length) {
            const res = await fetch("/api/cart/merge", {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ items }),
            });
            if (res.ok) {
              const data = (await res.json().catch(() => ({}))) as CartPayload;
              merged = data.lines ?? serverLines;
              writeLocal({});
            } else {
              // Penggabungan gagal: jangan hapus keranjang tamu, muat ulang server.
              const fresh = await readServerCart();
              merged = fresh.lines;
            }
          }

          if (!cancelled) {
            applySource("server");
            setLines(merged);
            setLoading(false);
          }
          return;
        }

        if (status === 401) {
          const lookup = await loadLookup();
          if (!cancelled) {
            applySource("guest");
            setLines(linesFromLocal(readLocal(), lookup));
            setLoading(false);
          }
          return;
        }

        // 429/5xx: coba lagi, jangan menyimpulkan tamu.
        await sleep(500 * (attempt + 1));
      }

      // Sopan: tetap tampilkan isi lokal, tetapi tandai sumber belum pasti.
      const lookup = await loadLookup();
      if (!cancelled) {
        applySource(lastStatus === 401 ? "guest" : "unknown");
        setLines(linesFromLocal(readLocal(), lookup));
        setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      alive.current = false;
    };
  }, [applySource]);

  const add = useCallback(
    async (key: string, qty: number): Promise<ActionResult> => {
      if (sourceRef.current !== "guest") {
        const res = await fetch("/api/cart", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ key, qty }),
        });
        if (res.ok) {
          await refreshServer();
          return { ok: true };
        }
        if (res.status !== 401) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          return { ok: false, error: data.error ?? "Gagal menambah ke keranjang" };
        }
        applySource("guest");
      }

      const map = readLocal();
      map[key] = (map[key] ?? 0) + qty;
      writeLocal(map);
      setLines(linesFromLocal(map, await loadLookup()));
      return { ok: true };
    },
    [applySource, refreshServer],
  );

  const setQty = useCallback(
    async (key: string, qty: number) => {
      if (sourceRef.current !== "guest") {
        const line = lines.find((l) => l.key === key);
        if (line?.itemId) {
          const res = await fetch(`/api/cart/${line.itemId}`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ qty }),
          });
          if (res.ok) {
            await refreshServer();
            return;
          }
          if (res.status !== 401) return;
        }
        applySource("guest");
      }

      const map = readLocal();
      if (qty <= 0) delete map[key];
      else map[key] = qty;
      writeLocal(map);
      setLines(linesFromLocal(map, await loadLookup()));
    },
    [applySource, lines, refreshServer],
  );

  const remove = useCallback(
    async (key: string) => {
      if (sourceRef.current !== "guest") {
        const line = lines.find((l) => l.key === key);
        if (line?.itemId) {
          const res = await fetch(`/api/cart/${line.itemId}`, { method: "DELETE" });
          if (res.ok) {
            await refreshServer();
            return;
          }
          if (res.status !== 401) return;
        }
        applySource("guest");
      }

      const map = readLocal();
      delete map[key];
      writeLocal(map);
      setLines(linesFromLocal(map, await loadLookup()));
    },
    [applySource, lines, refreshServer],
  );

  const clear = useCallback(async () => {
    if (sourceRef.current === "server") {
      await fetch("/api/cart", { method: "DELETE" });
      setLines([]);
      return;
    }
    writeLocal({});
    setLines([]);
  }, []);

  const value = useMemo(
    () => ({
      lines,
      count: lines.reduce((n, l) => n + l.qty, 0),
      subtotal: lines.reduce((n, l) => n + l.price * l.qty, 0),
      source,
      loading,
      add,
      setQty,
      remove,
      clear,
    }),
    [lines, source, loading, add, setQty, remove, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart harus dipakai di dalam CartProvider");
  return ctx;
}
