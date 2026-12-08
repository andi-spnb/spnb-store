"use client";

import { useCallback, useEffect, useState } from "react";

type State = "connected" | "waiting-qr" | "starting" | "disconnected" | "unreachable" | "unknown";

const LABEL: Record<State, string> = {
  connected: "Terhubung",
  "waiting-qr": "Menunggu pindai QR",
  starting: "Menyiapkan",
  disconnected: "Terputus",
  unreachable: "Gateway tidak berjalan",
  unknown: "Status tidak diketahui",
};

const TONE: Record<State, string> = {
  connected: "text-ok",
  "waiting-qr": "text-warn",
  starting: "text-muted",
  disconnected: "text-danger",
  unreachable: "text-danger",
  unknown: "text-muted",
};

// Panel WhatsApp (8 Des 2026): status gateway, QR yang diperbarui otomatis,
// dan form kirim tes. Semua lewat proxy admin; token gateway tetap di server.
export function WaPanel() {
  const [state, setState] = useState<State>("unknown");
  const [qr, setQr] = useState<string | null>(null);
  const [target, setTarget] = useState("+6281234567890");
  const [message, setMessage] = useState("Tes gateway WhatsApp SPNB DIGITAL.");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const muatStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/wa/status", { cache: "no-store" });
      const data = (await res.json()) as { state?: State };
      setState(data.state ?? "unknown");
      return data.state ?? "unknown";
    } catch {
      setState("unreachable");
      return "unreachable" as const;
    }
  }, []);

  const muatQr = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/wa/qr", { cache: "no-store" });
      const data = (await res.json()) as { qr?: string | null };
      setQr(data.qr ?? null);
    } catch {
      setQr(null);
    }
  }, []);

  useEffect(() => {
    let stop = false;
    const tick = async () => {
      const now = await muatStatus();
      if (stop) return;
      if (now === "waiting-qr") await muatQr();
      else setQr(null);
    };
    void tick();
    const timer = setInterval(tick, 8000);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [muatStatus, muatQr]);

  const kirimTes = async () => {
    setSending(true);
    setResult(null);
    try {
      const res = await fetch("/api/admin/wa/test", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ target, message }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      setResult(
        res.ok
          ? { ok: true, text: "Pesan tes masuk antrean gateway. Cek WhatsApp tujuan." }
          : { ok: false, text: data?.error ?? "Gagal mengirim pesan tes." },
      );
      await muatStatus();
    } catch {
      setResult({ ok: false, text: "Gateway tidak merespon." });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="glass rounded-3xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold">WhatsApp gateway</p>
        <span className={`text-[12px] font-semibold ${TONE[state]}`}>{LABEL[state]}</span>
      </div>

      {state === "unreachable" ? (
        <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
          Gateway belum berjalan. Nyalakan dengan <code className="font-mono text-[12px]">cd wa-gateway && npm run dev</code>{" "}
          lalu muat ulang halaman ini.
        </p>
      ) : null}

      {state === "waiting-qr" ? (
        <div className="mt-3 flex flex-col items-center gap-3 rounded-2xl bg-surface-2 p-4 sm:flex-row sm:items-start">
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} alt="QR WhatsApp gateway" className="h-[220px] w-[220px] rounded-xl bg-white p-2" />
          ) : (
            <div className="grid h-[220px] w-[220px] place-items-center rounded-xl bg-surface text-[12px] text-muted">
              Menyiapkan QR…
            </div>
          )}
          <div className="min-w-0 text-[12.5px] leading-relaxed text-muted">
            <p className="font-semibold text-fg">Pindai dengan nomor WhatsApp SPNB</p>
            <p className="mt-1">WhatsApp → Perangkat tertaut → Tautkan perangkat → pindai QR ini.</p>
            <p className="mt-1 text-[11.5px] text-faint">QR berganti otomatis tiap beberapa detik. Halaman ini memperbaruinya sendiri.</p>
          </div>
        </div>
      ) : null}

      {state === "connected" ? (
        <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
          Gateway siap mengirim. Notifikasi pesanan (dibayar, akun terkirim) otomatis dikirim ke nomor pelanggan yang mengaktifkan WhatsApp.
        </p>
      ) : null}

      <div className="mt-4 border-t border-line pt-4">
        <p className="text-[12px] font-semibold text-soft">Kirim pesan tes</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-[180px_1fr_auto]">
          <input
            suppressHydrationWarning
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder="+6281234567890"
            aria-label="Nomor tujuan"
            className="field h-10 text-[13px]"
          />
          <input
            suppressHydrationWarning
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Isi pesan"
            aria-label="Isi pesan tes"
            className="field h-10 text-[13px]"
          />
          <button
            suppressHydrationWarning
            type="button"
            onClick={kirimTes}
            disabled={sending || state !== "connected"}
            className="btn-primary h-10 px-4 text-[12.5px] disabled:opacity-50"
          >
            {sending ? "Mengirim…" : "Kirim tes"}
          </button>
        </div>
        {result ? (
          <p role={result.ok ? "status" : "alert"} className={`mt-2 text-[12px] ${result.ok ? "text-ok" : "text-danger"}`}>
            {result.text}
          </p>
        ) : null}
      </div>
    </div>
  );
}
