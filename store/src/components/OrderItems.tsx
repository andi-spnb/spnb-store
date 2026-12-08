"use client";

import { useState } from "react";
import { IconEye } from "./icons";

type ItemView = {
  id: string;
  title: string;
  variant: string;
  qty: number;
  unitPrice: number;
  status: string;
  credentialCount: number;
  warrantyDays: number | null;
};

const ITEM_LABELS: Record<string, { label: string; cls: string }> = {
  AWAITING_PAYMENT: { label: "Menunggu bayar", cls: "text-warn" },
  QUEUED: { label: "Antre", cls: "text-haze" },
  SENDING: { label: "Mengirim", cls: "text-haze" },
  RETRY_WAIT: { label: "Menunggu ulang", cls: "text-warn" },
  WAITING_SUPPLIER_BALANCE: { label: "Menunggu saldo", cls: "text-warn" },
  OUT_OF_STOCK: { label: "Stok habis", cls: "text-danger" },
  RECONCILING: { label: "Dicek", cls: "text-warn" },
  NEEDS_REVIEW: { label: "Perlu pemeriksaan", cls: "text-warn" },
  MANUAL_PENDING: { label: "Manual", cls: "text-warn" },
  DELIVERED: { label: "Terkirim", cls: "text-ok" },
  REFUND_PENDING: { label: "Refund", cls: "text-warn" },
  REFUNDED: { label: "Direfund", cls: "text-faint" },
};

export function OrderItems({ orderNo, items }: { orderNo: string; items: ItemView[] }) {
  const [creds, setCreds] = useState<Record<string, string[]>>({});
  const [revealing, setRevealing] = useState(false);
  const [error, setError] = useState("");

  const reveal = async () => {
    if (revealing) return;
    setRevealing(true);
    setError("");
    const res = await fetch(`/api/orders/${orderNo}/reveal`, { method: "POST", cache: "no-store" });
    if (!res.ok) {
      setError("Gagal membuka kredensial. Coba lagi.");
      setRevealing(false);
      return;
    }
    const data = (await res.json()) as { credentials: { itemId: string; position: number; credential: string }[] };
    const map: Record<string, string[]> = {};
    for (const c of data.credentials) (map[c.itemId] ??= []).push(c.credential);
    setCreds(map);
    setRevealing(false);
  };

  const anyCreds = items.some((i) => i.credentialCount > 0);

  return (
    <div className="space-y-3.5">
      {items.map((item) => {
        const meta = ITEM_LABELS[item.status] ?? { label: item.status, cls: "text-muted" };
        const shown = creds[item.id];
        return (
          <div key={item.id} className="glass rounded-3xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <p className="text-[15px] font-bold">{item.title}</p>
              <span className={`text-[12.5px] font-semibold ${meta.cls}`}>• {meta.label}</span>
            </div>
            <p className="mt-0.5 text-[12.5px] text-muted">
              {item.variant} × {item.qty}
            </p>

            {shown ? (
              <div className="mt-3 space-y-2">
                {shown.map((c, i) => (
                  <div key={i} className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2.5">
                    <code className="min-w-0 flex-1 [overflow-wrap:anywhere] font-mono text-[13px] text-fg">{c}</code>
                  </div>
                ))}
                <p className="text-[11.5px] text-faint">Simpan kredensial ini. Pembukaan tercatat di riwayat akses.</p>
              </div>
            ) : item.credentialCount > 0 ? (
              <div className="mt-3 rounded-xl border border-line bg-surface px-3 py-2.5">
                <div className="flex items-center justify-between gap-3">
                  <code className="font-mono text-[13px] tracking-widest text-muted">••••••••••••••••</code>
                  <button suppressHydrationWarning type="button" onClick={() => void reveal()} disabled={revealing} className="btn-ghost h-9 px-3.5 text-[12.5px] disabled:opacity-50">
                    <IconEye className="h-4 w-4" /> {revealing ? "Membuka…" : `Tampilkan (${item.credentialCount})`}
                  </button>
                </div>
              </div>
            ) : null}

            {item.warrantyDays ? (
              <p className="mt-3 text-[12px] text-muted">Garansi {item.warrantyDays} hari sejak pembelian.</p>
            ) : null}
          </div>
        );
      })}
      {error ? <p className="text-[12.5px] text-danger">{error}</p> : null}
      {anyCreds && !Object.keys(creds).length ? (
        <p className="text-[11.5px] text-faint">
          Kredensial disembunyikan. Membuka kredensial tercatat di riwayat akses (audit log).
        </p>
      ) : null}
    </div>
  );
}

export function ClaimForm({ orderNo, items }: { orderNo: string; items: ItemView[] }) {
  const eligible = items.filter((i) => i.status === "DELIVERED");
  const [itemId, setItemId] = useState(eligible[0]?.id ?? "");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  if (!eligible.length) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const res = await fetch(`/api/orders/${orderNo}/claim`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ itemId, reason }),
    });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "Gagal mengirim klaim.");
      setBusy(false);
      return;
    }
    setDone(true);
    setBusy(false);
  };

  if (done) {
    return (
      <div className="rounded-3xl border border-ok/25 bg-[#123328] p-5 text-[13px] leading-relaxed text-ok">
        Klaim tercatat. Tim kami meninjau dan menghubungi kamu lewat WhatsApp/email.
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="glass space-y-3 rounded-3xl p-5">
      <p className="text-sm font-bold">Ajukan klaim garansi</p>
      {eligible.length > 1 ? (
        <select suppressHydrationWarning value={itemId} onChange={(e) => setItemId(e.target.value)} className="field" aria-label="Pilih item">
          {eligible.map((i) => (
            <option key={i.id} value={i.id} className="bg-surface-solid">
              {i.title} · {i.variant}
            </option>
          ))}
        </select>
      ) : null}
      <textarea suppressHydrationWarning
        required
        minLength={10}
        rows={3}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className="field h-auto py-3"
        placeholder="Jelaskan masalahnya (akun tidak bisa login, sudah berganti sandi, dll.)"
      />
      {error ? <p className="text-[12.5px] text-danger">{error}</p> : null}
      <button suppressHydrationWarning type="submit" disabled={busy} className="btn-ghost h-11 w-full text-sm disabled:opacity-50">
        {busy ? "Mengirim…" : "Kirim klaim"}
      </button>
    </form>
  );
}
