"use client";

import { useEffect, useState } from "react";
import { rupiah } from "@/lib/format";
import { IconCart, IconSearch, IconUser } from "./icons";
import { ThemeToggle } from "./ThemeToggle";
import { useCart } from "./CartProvider";
import { useSession } from "./SessionProvider";
import Link from "next/link";
import { usePathname } from "next/navigation";
const NAV = [
  { href: "/", label: "Beranda" },
  { href: "/katalog", label: "Katalog" },
  // Pesanan sebelumnya hanya ada di bottom navigation ponsel, sehingga di
  // desktop tidak ada jalan ke daftar pesanan (bug 8 Des 2026).
  { href: "/pesanan", label: "Pesanan" },
  { href: "/#cara-beli", label: "Cara Beli" },
  { href: "/artikel", label: "Artikel" },
  { href: "/faq", label: "FAQ" },
];

export default function Header() {
  const { count } = useCart();
  const { user, resolved } = useSession();
  const firstName = user?.name?.split(" ")[0] ?? "";
  const pathname = usePathname();
  const [q, setQ] = useState("");

  useEffect(() => {
    if (pathname === "/katalog") {
      const params = new URLSearchParams(window.location.search);
      setQ(params.get("q") ?? "");
    }
  }, [pathname]);

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bar backdrop-blur-md">
      <div className="mx-auto flex h-[68px] max-w-[1280px] items-center justify-between gap-4 px-5 md:px-10">
        <Link href="/" className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-[radial-gradient(circle_at_30%_20%,#fff,#c6dfef)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/logo.png" alt="" className="h-7 w-auto" width={427} height={691} />
          </span>
          <span className="hidden leading-tight sm:block">
            <span className="block text-[13px] font-bold tracking-[0.08em]">SPNB DIGITAL</span>
            <span className="block text-[8.5px] font-semibold tracking-[0.2em] text-muted">TOKO PREMIUM</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-4 md:flex lg:gap-7">
          {NAV.map((n) => {
            const active =
              n.href === "/"
                ? pathname === "/"
                : pathname === n.href || pathname.startsWith(`${n.href}/`);
            return (
              <Link
                key={n.label}
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={`whitespace-nowrap text-sm ${active ? "font-bold text-fg" : "font-medium text-muted hover:text-fg"}`}
              >
                {n.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          <form action="/katalog" className="hidden items-center rounded-full border border-line bg-surface lg:flex">
            <IconSearch className="ml-3.5 h-4 w-4 text-faint" />
            <input
              suppressHydrationWarning
              name="q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari produk…"
              aria-label="Cari produk"
              className="w-40 bg-transparent px-2.5 py-2 text-[13px] outline-none placeholder:text-faint"
            />
          </form>
          <ThemeToggle />
          <Link href="/keranjang" aria-label="Keranjang" className="relative grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface">
            <IconCart className="h-[18px] w-[18px] text-fg" />
            {count > 0 && (
              <span className="absolute -right-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-cyan px-1 text-[9.5px] font-bold text-ink">
                {count}
              </span>
            )}
          </Link>
          {user ? (
            <>
              <Link
                href="/akun"
                aria-label={`Akun ${firstName}`}
                className="hidden max-w-[140px] items-center gap-2 rounded-full border border-line bg-surface px-3 py-2 text-[12px] font-semibold text-fg hover:border-line-strong sm:inline-flex"
              >
                <span className="grid h-5 w-5 place-items-center rounded-full bg-cyan text-[10px] font-bold text-ink">
                  {firstName.charAt(0).toUpperCase()}
                </span>
                <span className="truncate">{firstName}</span>
              </Link>
              <Link href="/akun" aria-label="Akun" className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface sm:hidden">
                <IconUser className="h-[18px] w-[18px] text-fg" />
              </Link>
            </>
          ) : (
            <Link
              href="/masuk"
              className="inline-flex h-10 items-center rounded-xl border border-line bg-surface px-3.5 text-[12.5px] font-semibold text-fg hover:border-line-strong"
            >
              Masuk
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

export function MobileSearch() {
  return (
    <form action="/katalog" className="px-5 pt-3 md:hidden">
      <div className="flex items-center gap-2.5 rounded-full border border-line bg-surface px-4">
        <IconSearch className="h-4 w-4 text-faint" />
        <input
          suppressHydrationWarning
          name="q"
          placeholder="Cari produk…"
          aria-label="Cari produk"
          className="w-full bg-transparent py-3 text-sm outline-none placeholder:text-faint"
        />
      </div>
    </form>
  );
}
