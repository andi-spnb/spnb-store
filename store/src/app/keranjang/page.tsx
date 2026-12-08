"use client";

import Link from "next/link";
import { useCart } from "@/components/CartProvider";
import { rupiah } from "@/lib/format";
import { IconAlert } from "@/components/icons";

export default function KeranjangPage() {
  const { lines, count, subtotal, setQty, remove, loading, source } = useCart();

  return (
    <div className="mx-auto max-w-[1100px] px-5 py-8 md:px-10 md:py-12">
      <h1 className="text-[34px] font-bold tracking-tight">
        Keranjang <span className="text-[15px] font-semibold text-muted">{count} item</span>
      </h1>

      {loading ? (
        <p className="mt-8 text-sm text-muted">Memuat keranjang…</p>
      ) : lines.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-line px-6 py-14 text-center">
          <p className="text-[15px] font-semibold">Keranjang masih kosong.</p>
          <p className="mt-1.5 text-[13px] text-muted">Pilih produk dan varian, lalu kembali ke sini.</p>
          <Link href="/katalog" className="btn-primary mt-5 h-11 px-6 text-sm">
            Lihat katalog
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-6 flex gap-3 rounded-2xl border border-warn/25 bg-[#2E2A16] p-4">
            <IconAlert className="mt-0.5 h-[18px] w-[18px] shrink-0 text-warn" />
            <p className="text-[13px] leading-relaxed text-warn">
              Harga di keranjang hanya perkiraan. Harga final dihitung ulang di server saat checkout.
            </p>
          </div>

          <div className="mt-6 flex flex-col items-start gap-5 lg:flex-row">
            <div className="w-full min-w-0 flex-1 space-y-3.5">
              {lines.map((line) => (
                <div key={line.key} className="glass flex items-center gap-4 rounded-3xl p-4">
                  <div
                    className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl text-2xl font-bold text-fg"
                    style={{ background: `linear-gradient(135deg, #00b6dd, #0071bc)` }}
                  >
                    {line.title.charAt(0)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] font-bold">{line.title}</p>
                    <p className="text-[12.5px] text-muted">{line.variantLabel}</p>
                    <div className="mt-2 flex h-8 items-center rounded-full border border-line bg-surface-2 w-fit">
                      <button suppressHydrationWarning
                        type="button"
                        onClick={() => void setQty(line.key, line.qty - 1)}
                        className="grid h-8 w-8 place-items-center rounded-l-full text-soft hover:text-fg"
                        aria-label="Kurangi jumlah"
                      >
                        −
                      </button>
                      <span className="w-7 text-center text-[12.5px] font-bold">{line.qty}</span>
                      <button suppressHydrationWarning
                        type="button"
                        onClick={() => void setQty(line.key, Math.min(line.qty + 1, Math.max(1, line.maxQty, line.stock)))}
                        className="grid h-8 w-8 place-items-center rounded-r-full text-soft hover:text-fg"
                        aria-label="Tambah jumlah"
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[14.5px] font-bold">{rupiah(line.price * line.qty)}</p>
                    <button suppressHydrationWarning
                      type="button"
                      onClick={() => void remove(line.key)}
                      className="mt-1 text-[11.5px] font-semibold text-danger hover:underline"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <aside className="glass sticky top-24 w-full space-y-4 rounded-3xl p-6 lg:w-[360px]">
              <p className="text-base font-bold">Ringkasan</p>
              <div className="flex justify-between text-[13px]">
                <span className="text-muted">{count} item</span>
                <span className="font-semibold">{rupiah(subtotal)}</span>
              </div>
              <div className="flex justify-between text-[13px]">
                <span className="text-muted">Biaya QRIS (0,7%)</span>
                <span className="font-semibold text-haze">Sudah termasuk</span>
              </div>
              <div className="flex items-center justify-between border-t border-line pt-4">
                <span className="text-sm font-semibold text-fg">Total</span>
                <span className="text-[22px] font-bold tracking-tight">{rupiah(subtotal)}</span>
              </div>
              {source !== "guest" ? (
                <Link href="/checkout" className="btn-primary h-[50px] w-full text-sm">
                  Lanjut ke Checkout
                </Link>
              ) : (
                <Link href="/masuk?next=/checkout" className="btn-primary h-[50px] w-full text-sm">
                  Masuk untuk melanjutkan
                </Link>
              )}
              <Link href="/katalog" className="block text-center text-[13px] font-semibold text-haze hover:text-fg">
                atau lanjut belanja
              </Link>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
