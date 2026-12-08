"use client";

import { useState } from "react";
import { IconCheck, IconCopy, IconEye } from "./icons";

export function CredentialReveal({ value, note }: { value: string; note?: string }) {
  const [shown, setShown] = useState(false);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="rounded-2xl border border-line-strong bg-bar p-4">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted">Kredensial</span>
        <span className="flex gap-2">
          <button suppressHydrationWarning
            type="button"
            onClick={() => setShown((v) => !v)}
            className="flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 text-[11.5px] font-semibold text-fg hover:bg-surface-2"
          >
            <IconEye className="h-3.5 w-3.5" />
            {shown ? "Sembunyikan" : "Tampilkan"}
          </button>
          <button suppressHydrationWarning
            type="button"
            onClick={copy}
            className="flex items-center gap-1.5 rounded-full bg-surface-2 px-3 py-1.5 text-[11.5px] font-semibold text-fg hover:bg-surface-2"
          >
            {copied ? <IconCheck className="h-3.5 w-3.5 text-ok" /> : <IconCopy className="h-3.5 w-3.5" />}
            {copied ? "Tersalin" : "Salin"}
          </button>
        </span>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-surface-2 px-3 py-2.5">
        <code className="[overflow-wrap:anywhere] font-mono text-[13px] text-fg">
          {shown ? value : "••••••••••••••••"}
        </code>
        <span className="shrink-0 text-[11px] text-faint">1 akun</span>
      </div>
      <p className="mt-2.5 text-[11px] text-faint">
        {note ?? "Kredensial tersembunyi. Membuka kredensial tercatat di riwayat akses."}
      </p>
    </div>
  );
}
