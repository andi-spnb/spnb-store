"use client";

import { useState } from "react";
import { IconCheck, IconCopy, IconEye } from "./icons";

type Akun = { position: number; credential: string };

// Riwayat akun untuk admin (D-87): buka teks akun langsung dari halaman
// riwayat pembelian, tanpa membuka pesanan satu per satu. Setiap pembukaan
// dicatat di audit log lewat /api/admin/credentials/reveal.
export function AdminCredentialReveal({ itemId, count }: { itemId: string; count: number }) {
  const [akun, setAkun] = useState<Akun[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<number | null>(null);

  const buka = async () => {
    if (akun) {
      setAkun(null);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/credentials/reveal", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ itemId }),
      });
      const data = (await res.json()) as { credentials?: Akun[]; error?: string };
      if (!res.ok || !data.credentials) {
        setError(data.error ?? "Gagal membuka akun.");
      } else {
        setAkun(data.credentials);
      }
    } catch {
      setError("Gagal membuka akun.");
    } finally {
      setLoading(false);
    }
  };

  const salin = async (position: number, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(position);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      setCopied(null);
    }
  };

  return (
    <div className="mt-1.5">
      <button
        suppressHydrationWarning
        type="button"
        onClick={buka}
        disabled={loading}
        className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1 text-[11.5px] font-semibold text-fg hover:bg-surface-2 disabled:opacity-60"
      >
        <IconEye className="h-3.5 w-3.5" />
        {loading ? "Membuka…" : akun ? "Sembunyikan akun" : `Tampilkan akun (${count})`}
      </button>
      {error ? <p className="mt-1 text-[11.5px] text-danger">{error}</p> : null}
      {akun ? (
        <ul className="mt-1.5 space-y-1">
          {akun.map((a) => (
            <li key={a.position} className="flex items-center justify-between gap-2 rounded-xl bg-surface-2 px-3 py-2">
              <code className="min-w-0 [overflow-wrap:anywhere] font-mono text-[12.5px] text-fg">
                {akun.length > 1 ? `${a.position}. ` : ""}
                {a.credential}
              </code>
              <button
                suppressHydrationWarning
                type="button"
                onClick={() => salin(a.position, a.credential)}
                className="shrink-0 text-[11px] font-semibold text-haze hover:text-fg"
              >
                {copied === a.position ? <IconCheck className="h-3.5 w-3.5 text-ok" /> : <IconCopy className="h-3.5 w-3.5" />}
                <span className="sr-only">Salin akun</span>
              </button>
            </li>
          ))}
          <li className="text-[11px] text-faint">Pembukaan akun tercatat di riwayat akses (audit log).</li>
        </ul>
      ) : null}
    </div>
  );
}
