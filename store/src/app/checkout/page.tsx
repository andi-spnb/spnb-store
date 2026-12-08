"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCart } from "@/components/CartProvider";
import { rupiah } from "@/lib/format";

export default function CheckoutPage() {
  const { lines, subtotal, clear, loading, source } = useCart();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (!lines.length || busy) return;
    setBusy(true);
    setError("");
    const res = await fetch("/api/orders", { method: "POST", cache: "no-store" });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string; code?: string };
      setError(
        res.status === 401
          ? "Sesi akun tidak terbaca. Muat ulang halaman ini; bila tetap muncul, masuk sekali lagi."
          : (data.error ?? "Gagal membuat pesanan. Coba lagi."),
      );
      setBusy(false);
      return;
    }
    const { orderNo } = (await res.json()) as { orderNo: string };
    await clear();
    router.push(`/pesan/${orderNo}`);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[800px] px-5 py-16 text-center">
        <h1 className="text-[30px] font-bold tracking-tight">Checkout</h1>
        <p className="mt-3 text-sm text-muted">Memuat keranjang…</p>
      </div>
    );
  }

  if (source === "unknown") {
    return (
      <div className="mx-auto max-w-[800px] px-5 py-16 text-center">
        <h1 className="text-[30px] font-bold tracking-tight">Checkout</h1>
        <p className="mt-3 text-sm text-muted">Sedang memeriksa sesi akun Anda…</p>
        <button
          suppressHydrationWarning
          type="button"
          onClick={() => window.location.reload()}
          className="btn-ghost mt-6 h-11 px-6 text-sm"
        >
          Muat ulang halaman
        </button>
      </div>
    );
  }

  if (source === "guest") {
    return (
      <div className="mx-auto max-w-[800px] px-5 py-16 text-center">
        <h1 className="text-[30px] font-bold tracking-tight">Checkout</h1>
        <p className="mt-3 text-sm text-muted">Masuk dulu untuk melanjutkan ke pembayaran.</p>
        <div className="mt-6 flex flex-col items-center gap-3">
          <Link href="/masuk?next=/checkout" className="btn-primary h-12 w-full max-w-[280px] text-sm">
            Masuk
          </Link>
          <Link href="/daftar?next=/checkout" className="text-[13px] font-semibold text-haze hover:text-fg">
            Belum punya akun? Daftar
          </Link>
        </div>
      </div>
    );
  }

  if (!lines.length) {
    return (
      <div className="mx-auto max-w-[800px] px-5 py-16 text-center">
        <h1 className="text-[30px] font-bold tracking-tight">Checkout</h1>
        <p className="mt-3 text-sm text-muted">Keranjang kosong, tidak ada yang bisa dibayar.</p>
        <Link href="/katalog" className="btn-primary mt-6 h-11 px-6 text-sm">
          Lihat katalog
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[900px] px-5 py-8 md:px-10 md:py-12">
      <h1 className="text-[34px] font-bold tracking-tight">Checkout</h1>
      <p className="mt-1.5 text-sm text-muted">Periksa pesanan, lalu bayar dengan satu QRIS.</p>

      {error ? (
        <p className="mt-5 rounded-2xl border border-danger/40 bg-[#33201F] px-4 py-3 text-[13px] text-danger">{error}</p>
      ) : null}

      <div className="mt-6 space-y-3">
        {lines.map((line) => (
          <div key={line.key} className="glass flex items-center justify-between gap-4 rounded-2xl px-4 py-3.5">
            <div>
              <p className="text-[14px] font-bold">{line.title}</p>
              <p className="text-[12px] text-muted">
                {line.variantLabel} × {line.qty}
              </p>
            </div>
            <p className="text-[14px] font-bold">{rupiah(line.price * line.qty)}</p>
          </div>
        ))}
      </div>

      <div className="glass mt-5 space-y-3 rounded-3xl p-6">
        <div className="flex justify-between text-[13px]">
          <span className="text-muted">Subtotal</span>
          <span className="font-semibold">{rupiah(subtotal)}</span>
        </div>
        <div className="flex justify-between text-[13px]">
          <span className="text-muted">Biaya QRIS (0,7%)</span>
          <span className="font-semibold text-haze">Sudah termasuk</span>
        </div>
        <div className="flex items-center justify-between border-t border-line pt-4">
          <span className="text-sm font-semibold text-fg">Total bayar</span>
          <span className="text-[24px] font-bold tracking-tight">{rupiah(subtotal)}</span>
        </div>
        <button suppressHydrationWarning type="button" onClick={() => void submit()} disabled={busy} className="btn-primary h-[52px] w-full text-[15px] disabled:opacity-50">
          {busy ? "Membuat pesanan…" : "Buat Pesanan & Bayar"}
        </button>
        <p className="text-center text-[11.5px] text-faint">
          Setelah pesanan dibuat, QRIS berlaku 15 menit. Pesanan kedaluwarsa bisa dibuat ulang.
        </p>
        <p className="text-center text-[11.5px] text-faint">
          Dengan membuat pesanan, Anda menyetujui{" "}
          <Link href="/syarat-ketentuan" className="underline underline-offset-2 hover:text-soft">
            Syarat &amp; Ketentuan
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
