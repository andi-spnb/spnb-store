import type { ReactNode } from "react";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { AdminNav, type AdminNavGroup } from "./AdminNav";

// Grup menu admin: konten toko, transaksi, lalu sistem. Dipakai desktop dan
// menu ponsel sehingga kedua tampilan tidak pernah berbeda isi.
const GROUPS: AdminNavGroup[] = [
  {
    title: "Panel Admin",
    items: [
      { href: "/admin", label: "Dashboard" },
      { href: "/admin/katalog", label: "Katalog" },
      { href: "/admin/banner", label: "Banner" },
      { href: "/admin/artikel", label: "Artikel" },
      { href: "/admin/konten", label: "Konten & SEO" },
    ],
  },
  {
    title: "Transaksi",
    items: [
      { href: "/admin/pesanan", label: "Pesanan" },
      { href: "/admin/antrean", label: "Antrean" },
      { href: "/admin/klaim", label: "Klaim" },
      { href: "/admin/laporan", label: "Laporan" },
    ],
  },
  {
    title: "Sistem",
    items: [
      { href: "/admin/harga", label: "Harga" },
      { href: "/admin/notifikasi", label: "Notifikasi" },
      { href: "/admin/supplier", label: "Supplier" },
      { href: "/admin/pengaturan", label: "Pengaturan" },
      { href: "/admin/pengguna", label: "Pengguna" },
      { href: "/admin/audit", label: "Audit" },
    ],
  },
];

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await requireAdmin();
  const firstName = session.user.name.split(" ")[0];
  const isOwner = session.user.role === "OWNER";

  return (
    <div className="mx-auto flex max-w-[1280px] flex-col gap-4 px-5 pb-28 pt-6 md:px-10 md:pt-8 lg:flex-row lg:gap-8 lg:pb-8">
      <AdminNav groups={GROUPS} />

      <div className="min-w-0 flex-1">
        <div className="mb-5 flex items-center justify-between gap-3 lg:hidden">
          <Link href="/" className="inline-flex min-h-[34px] shrink-0 items-center whitespace-nowrap text-[12.5px] text-haze">
            ← Ke toko
          </Link>
          <p className="whitespace-nowrap text-[12.5px] text-muted">
            <span className="font-semibold text-fg">{firstName}</span>
            <span className="ml-2 rounded-full border border-line px-2 py-0.5 text-[11px]">{session.user.role}</span>
          </p>
        </div>
        <div className="mb-6 hidden items-center justify-between lg:flex">
          <p className="text-[13px] text-muted">
            Masuk sebagai <span className="font-semibold text-fg">{firstName}</span>{" "}
            <span className="ml-1 rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">{session.user.role}</span>
          </p>
          {!isOwner ? <span className="text-[11.5px] text-faint">Beberapa aksi khusus OWNER</span> : null}
        </div>
        {children}
      </div>
    </div>
  );
}
