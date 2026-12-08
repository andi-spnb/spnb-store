import Link from "next/link";
import { IconTelegram, IconWA } from "./icons";

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-line">
      <div className="mx-auto max-w-[1280px] px-5 py-10 md:px-10">
        <div className="flex flex-col justify-between gap-8 md:flex-row">
          <div className="max-w-xs">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-[radial-gradient(circle_at_30%_20%,#fff,#c6dfef)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/assets/logo.png" alt="" className="h-6 w-auto" width={427} height={691} />
              </span>
              <span className="text-[12px] font-bold tracking-[0.08em]">SPNB DIGITAL</span>
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-muted">
              SPNB STORE menyediakan produk digital berkualitas premium dengan harga terjangkau. Akses mudah ke
              Netflix, Spotify, dan layanan digital lainnya dengan pelayanan terpercaya.
            </p>
          </div>
          <div className="flex gap-10 sm:gap-16">
            <div className="flex flex-col gap-1">
              <p className="text-[11px] font-bold tracking-[0.14em] text-faint">TOKO</p>
              <Link href="/katalog" className="inline-flex min-h-[34px] items-center text-[13.5px] text-soft hover:text-fg">Katalog</Link>
              <Link href="/keranjang" className="inline-flex min-h-[34px] items-center text-[13.5px] text-soft hover:text-fg">Keranjang</Link>
              <Link href="/pesanan" className="inline-flex min-h-[34px] items-center text-[13.5px] text-soft hover:text-fg">Pesanan</Link>
              <Link href="/artikel" className="inline-flex min-h-[34px] items-center text-[13.5px] text-soft hover:text-fg">Artikel</Link>
              <Link href="/makassar" className="inline-flex min-h-[34px] items-center text-[13.5px] text-soft hover:text-fg">Makassar</Link>
            </div>
            <div className="flex flex-col gap-1">
              <p className="text-[11px] font-bold tracking-[0.14em] text-faint">BANTUAN</p>
              <Link href="/syarat-ketentuan" className="inline-flex min-h-[34px] items-center text-[13.5px] text-soft hover:text-fg">Syarat &amp; Ketentuan</Link>
              <Link href="/garansi" className="inline-flex min-h-[34px] items-center text-[13.5px] text-soft hover:text-fg">Garansi</Link>
              <Link href="/faq" className="inline-flex min-h-[34px] items-center text-[13.5px] text-soft hover:text-fg">FAQ</Link>
              <a href="https://wa.me/628557573123" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[34px] items-center text-[13.5px] text-soft hover:text-fg">Kontak</a>
            </div>
          </div>
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-[12px] text-faint">
          <span>© 2026 SPNB DIGITAL · Semua harga dalam Rupiah</span>
          <span className="flex items-center gap-4">
            <a href="https://wa.me/628557573123" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className="grid h-10 w-10 -m-2 place-items-center rounded-full hover:bg-surface-2"><IconWA className="h-4 w-4" /></a>
            <a href="https://t.me/andispnbb" target="_blank" rel="noopener noreferrer" aria-label="Telegram" className="grid h-10 w-10 -m-2 place-items-center rounded-full hover:bg-surface-2"><IconTelegram className="h-4 w-4" /></a>
          </span>
        </div>
      </div>
    </footer>
  );
}
