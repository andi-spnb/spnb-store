"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "./CartProvider";
import { IconCart } from "./icons";

function HomeIcon({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={`h-[19px] w-[19px] ${active ? "text-fg" : "text-muted"}`} aria-hidden="true">
      <path d="M4 10.5 12 4l8 6.5V20h-5.5v-5h-5v5H4z" />
    </svg>
  );
}

function GridIcon({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className={`h-[19px] w-[19px] ${active ? "text-fg" : "text-muted"}`} aria-hidden="true">
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
      <rect x="13" y="13" width="7" height="7" rx="1.5" />
    </svg>
  );
}

function CartIcon({ active }: { active: boolean }) {
  return <IconCart className={`h-[19px] w-[19px] ${active ? "text-fg" : "text-muted"}`} />;
}

function OrderIcon({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className={`h-[19px] w-[19px] ${active ? "text-fg" : "text-muted"}`} aria-hidden="true">
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
      <path d="M9 8h6M9 12h4" />
    </svg>
  );
}

const ITEMS = [
  { href: "/", label: "Beranda", match: (p: string) => p === "/", Icon: HomeIcon },
  { href: "/katalog", label: "Katalog", match: (p: string) => p.startsWith("/katalog") || p.startsWith("/p/"), Icon: GridIcon },
  { href: "/keranjang", label: "Keranjang", match: (p: string) => p.startsWith("/keranjang") || p.startsWith("/checkout"), Icon: CartIcon },
  { href: "/pesanan", label: "Pesanan", match: (p: string) => p.startsWith("/pesanan"), Icon: OrderIcon },
];

export default function BottomNav() {
  const pathname = usePathname();
  const { count } = useCart();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bar backdrop-blur-md md:hidden">
      <div className="flex">
        {ITEMS.map(({ href, label, match, Icon }) => {
          const active = match(pathname);
          return (
            <Link key={label} href={href} className="relative flex flex-1 flex-col items-center gap-0.5 pb-2 pt-2.5">
              <span className="relative">
                <Icon active={active} />
                {label === "Keranjang" && count > 0 ? (
                  <span className="absolute -right-2 -top-1 grid h-[15px] min-w-[15px] place-items-center rounded-full bg-cyan px-1 text-[8.5px] font-bold text-ink">
                    {count}
                  </span>
                ) : null}
              </span>
              <span className={`text-[9.5px] ${active ? "font-bold text-fg" : "font-medium text-muted"}`}>{label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
