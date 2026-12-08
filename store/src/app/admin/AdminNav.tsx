"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Navigasi panel admin (D-81). Desktop: kolom sticky. Ponsel dan tablet:
// tombol menu bawaan <details> agar tetap bisa diakses tanpa JavaScript
// tambahan, dekat dengan jempol, dan tidak menutupi konten.

export type AdminNavItem = { href: string; label: string };
export type AdminNavGroup = { title: string; items: AdminNavItem[] };

export function AdminNav({ groups }: { groups: AdminNavGroup[] }) {
  const pathname = usePathname();

  const isActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      {/* Desktop */}
      <aside className="hidden w-[220px] shrink-0 lg:block">
        <div className="sticky top-24 space-y-5">
          {groups.map((g) => (
            <div key={g.title}>
              <p className="eyebrow mb-2">{g.title}</p>
              <div className="space-y-0.5">
                {g.items.map((n) => (
                  <Link
                    key={n.href}
                    href={n.href}
                    aria-current={isActive(n.href) ? "page" : undefined}
                    className={`block rounded-xl px-3.5 py-2.5 text-[13.5px] transition ${
                      isActive(n.href)
                        ? "bg-surface-2 font-semibold text-fg"
                        : "font-medium text-soft hover:bg-surface-2 hover:text-fg"
                    }`}
                  >
                    {n.label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
          <div className="border-t border-line pt-4">
            <Link href="/" className="block rounded-xl px-3.5 py-2.5 text-[13px] text-faint hover:text-fg">
              ← Ke toko
            </Link>
          </div>
        </div>
      </aside>

      {/* Ponsel dan tablet */}
      <div className="lg:hidden">
        <details className="group glass rounded-2xl">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-[13.5px] font-semibold marker:content-none">
            Menu panel admin
            <span aria-hidden="true" className="text-haze transition group-open:rotate-180">▾</span>
          </summary>
          <nav aria-label="Menu panel admin" className="grid grid-cols-1 gap-1 border-t border-line p-2 sm:grid-cols-2">
            {groups.flatMap((g) =>
              g.items.map((n) => (
                <Link
                  key={n.href}
                  href={n.href}
                  aria-current={isActive(n.href) ? "page" : undefined}
                  className={`flex min-h-[44px] items-center rounded-xl px-3 text-[13px] ${
                    isActive(n.href) ? "bg-surface-2 font-semibold text-fg" : "text-soft hover:bg-surface-2 hover:text-fg"
                  }`}
                >
                  {n.label}
                </Link>
              )),
            )}
          </nav>
        </details>
      </div>
    </>
  );
}
