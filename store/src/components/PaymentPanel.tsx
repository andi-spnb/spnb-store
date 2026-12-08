"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import { rupiah } from "@/lib/format";
import { IconAlert, IconInfo } from "@/components/icons";

export type PaymentView = {
  paymentStatus?: string | null;
  orderNo: string;
  status: string;
  total: number;
  qrContent: string | null;
  expiresAt: string | null;
};

export function PaymentPanel({ initial, mockMode }: { initial: PaymentView; mockMode: boolean }) {
  const router = useRouter();
  const [view, setView] = useState(initial);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [left, setLeft] = useState(0);
  const [busy, setBusy] = useState(false);

  const expiresAt = view.expiresAt ? new Date(view.expiresAt).getTime() : 0;

  useEffect(() => {
    if (!view.qrContent) return;
    QRCode.toDataURL(view.qrContent, { width: 560, margin: 1, color: { dark: "#06121d", light: "#ffffff" } }).then(setQrDataUrl);
  }, [view.qrContent]);

  useEffect(() => {
    if (!expiresAt) return;
    const tick = () => setLeft(Math.max(0, Math.floor((expiresAt - Date.now()) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [expiresAt]);

  const refresh = useCallback(async () => {
    const res = await fetch(`/api/orders/${initial.orderNo}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = (await res.json()) as {
      orderNo: string; status: string; total: number; expiresAt: string | null;
      payment: { status: string; qrContent: string | null; expiresAt: string | null } | null;
    };
    setView({
      orderNo: data.orderNo,
      status: data.status,
      total: data.total,
      qrContent: data.payment?.qrContent ?? null,
      expiresAt: data.payment?.expiresAt ?? data.expiresAt,
    });
  }, [initial.orderNo]);

  useEffect(() => {
    if (view.status !== "PENDING_PAYMENT") return;
    const t = setInterval(() => void refresh(), 5000); // D-71: polling internal tiap 5 detik
    return () => clearInterval(t);
  }, [view.status, refresh]);

  const cancel = async () => {
    if (busy) return;
    setBusy(true);
    await fetch(`/api/orders/${view.orderNo}/cancel`, { method: "POST", cache: "no-store" });
    await refresh();
    setBusy(false);
  };

  const simulate = async () => {
    if (busy) return;
    setBusy(true);
    await fetch("/api/dev/mock-pay", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ orderNo: view.orderNo }),
    });
    await refresh();
    setBusy(false);
  };

  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");

  // Pesanan yang sudah dibayar bisa berstatus PAID, PROCESSING, COMPLETED, atau
  // PARTIALLY_COMPLETED. Tanpa daftar ini, halaman bayar menampilkan QR yang
  // sudah lunas dan pembeli bisa mencoba membayar dua kali (bug 7 Des 2026).
  const SUDAH_DIBAYAR = ["PAID", "PROCESSING", "COMPLETED", "PARTIALLY_COMPLETED"];
  const sudahDibayar =
    view.paymentStatus === "PAID" || view.status === "PAID" || SUDAH_DIBAYAR.includes(view.status);

  if (sudahDibayar) {
    return (
      <div className="mx-auto max-w-[560px] px-5 py-16 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#123328] text-3xl text-ok">✓</div>
        <h1 className="mt-5 text-[30px] font-bold tracking-tight">Pembayaran diterima</h1>
        <p className="mt-3 text-sm leading-relaxed text-soft">
          Pesanan <strong>{view.orderNo}</strong> sudah dibayar. Item sedang diproses; kredensial tampil di halaman pesanan begitu terkirim.
        </p>
        <Link href={`/pesanan/${view.orderNo}`} className="btn-primary mt-7 h-12 w-full max-w-[320px] text-sm">
          Lihat pesanan
        </Link>
      </div>
    );
  }

  if (view.status === "PAYMENT_FAILED") {
    return (
      <div className="mx-auto max-w-[560px] px-5 py-16 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#33201F] text-3xl text-danger">!</div>
        <h1 className="mt-5 text-[30px] font-bold tracking-tight">Pembayaran gagal dibuat</h1>
        <p className="mt-3 text-sm leading-relaxed text-white/65">
          QR pembayaran tidak berhasil dibuat. Tidak ada dana yang terpotong; silakan buat pesanan baru.
        </p>
        <Link href="/katalog" className="btn-primary mt-7 h-12 w-full max-w-[320px] text-sm">
          Buat pesanan baru
        </Link>
      </div>
    );
  }

  if (view.status === "PAYMENT_EXPIRED" || (view.expiresAt && left <= 0 && view.status === "PENDING_PAYMENT")) {
    return (
      <div className="mx-auto max-w-[560px] px-5 py-16 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#33201F] text-3xl text-danger">!</div>
        <h1 className="mt-5 text-[30px] font-bold tracking-tight">Menunggu pembayaran lewat</h1>
        <p className="mt-3 text-sm leading-relaxed text-soft">
          QR kedaluwarsa tanpa pembayaran. Keranjang kamu masih ada; buat pesanan baru untuk mencoba lagi.
        </p>
        <Link href="/katalog" className="btn-primary mt-7 h-12 w-full max-w-[320px] text-sm">
          Buat pesanan baru
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1000px] px-5 py-8 md:px-10 md:py-12">
      <h1 className="text-[34px] font-bold tracking-tight">Halaman Bayar</h1>
      <p className="mt-1.5 text-sm text-muted">
        Pesanan <span className="font-mono text-fg">{view.orderNo}</span> · total {rupiah(view.total)}
      </p>

      <div className="mt-6 grid items-start gap-5 grid-cols-1 md:grid-cols-[440px_minmax(0,1fr)]">
        <div className="glass space-y-4 rounded-3xl p-6">
          <div className="mx-auto grid aspect-square w-full max-w-[280px] place-items-center rounded-2xl bg-white p-3">
            {qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qrDataUrl} alt={`Kode QR pembayaran ${rupiah(view.total)}`} className="h-full w-full object-contain" />
            ) : <span className="text-sm text-[#06121d]">Menyiapkan QR…</span>}
          </div>
          <div className="text-center">
            {mockMode ? (
              <p className="text-[12px] font-semibold tracking-widest text-warn">QR SIMULASI, TIDAK BISA DIPINDAI</p>
            ) : (
              <p className="text-[12px] font-semibold tracking-widest text-muted">SCAN DENGAN APLIKASI BANK / E-WALLET</p>
            )}
            <p className="mt-1 text-[26px] font-bold tracking-tight">{rupiah(view.total)}</p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="glass rounded-3xl p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-soft">Bayar dalam</p>
              <p className="font-mono text-[22px] font-bold tabular-nums" aria-live="polite">
                {mm}:{ss}
              </p>
            </div>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full rounded-full bg-cyan transition-all duration-1000"
                style={{ width: `${expiresAt ? Math.min(100, (left / (15 * 60)) * 100) : 0}%` }}
              />
            </div>
            <p className="mt-3 flex items-start gap-2 text-[12.5px] leading-relaxed text-muted">
              <IconInfo className="mt-0.5 h-4 w-4 shrink-0 text-haze" />
              Status pembayaran diperiksa otomatis tiap 5 detik. Jangan tutup halaman ini sampai status berubah.
            </p>
          </div>

          <button suppressHydrationWarning type="button" onClick={() => void cancel()} disabled={busy} className="w-full text-[12px] font-semibold text-faint hover:text-danger">
            Batalkan pesanan
          </button>

          {mockMode ? (
            <div className="rounded-3xl border border-warn/25 bg-[#2E2A16] p-5">
              <p className="flex items-start gap-2 text-[12.5px] leading-relaxed text-warn">
                <IconAlert className="mt-0.5 h-4 w-4 shrink-0" />
                Mode mock: QR ini bukan QRIS asli, aplikasi bank atau e-wallet akan menolaknya. Klik tombol di bawah
                untuk menandai lunas dan menguji alur verifikasi.
              </p>
              <button suppressHydrationWarning type="button" onClick={() => void simulate()} disabled={busy} className="btn-ghost mt-3 h-11 w-full text-sm disabled:opacity-50">
                {busy ? "Memproses…" : "Saya sudah bayar (simulasi)"}
              </button>
            </div>
          ) : null}

          {mockMode ? null : (
            <div className="glass rounded-3xl p-6">
              <p className="text-sm font-bold">Cara membayar</p>
              <ol className="mt-3 space-y-2 text-[13px] leading-relaxed text-soft">
                <li>1. Buka aplikasi bank atau e-wallet kamu.</li>
                <li>2. Pilih menu Bayar / Scan QRIS.</li>
                <li>3. Arahkan kamera ke kode QR di sebelah kiri.</li>
                <li>4. Pastikan nominal {rupiah(view.total)} lalu konfirmasi.</li>
              </ol>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
