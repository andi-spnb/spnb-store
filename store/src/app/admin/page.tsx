import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { availableSupplierBalance } from "@/modules/orders/service";
import { rupiah } from "@/lib/format";

export default async function AdminDashboard() {
  await requireAdmin();

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [todayOrders, todayPaid, reviewItems, mismatchPayments, published, drafts, balance, lastSync, expiredToday] =
    await Promise.all([
      prisma.order.count({ where: { createdAt: { gte: startOfDay } } }),
      prisma.order.aggregate({ _sum: { total: true }, where: { paidAt: { gte: startOfDay } } }),
      prisma.orderItem.count({ where: { status: { in: ["NEEDS_REVIEW", "OUT_OF_STOCK", "MANUAL_PENDING", "RECONCILING", "WAITING_SUPPLIER_BALANCE"] } } }),
      prisma.payment.count({ where: { status: "MISMATCH" } }),
      prisma.product.count({ where: { status: "PUBLISHED" } }),
      prisma.product.count({ where: { status: "DRAFT" } }),
      availableSupplierBalance(),
      prisma.syncRun.findFirst({ where: { type: "catalog" }, orderBy: { startedAt: "desc" } }),
      prisma.order.count({ where: { status: "PAYMENT_EXPIRED", createdAt: { gte: startOfDay } } }),
    ]);

  const cards = [
    { label: "Pesanan hari ini", value: String(todayOrders), sub: `${rupiah(todayPaid._sum.total ?? 0)} terbayar`, href: "/admin/pesanan" },
    { label: "Perlu ditinjau", value: String(reviewItems + mismatchPayments), sub: `${mismatchPayments} pembayaran tidak cocok`, href: "/admin/antrean" },
    { label: "Saldo supplier tersedia", value: rupiah(balance), sub: "setelah dikurangi modal terreserved", href: "/admin/supplier" },
    { label: "Katalog", value: `${published} publik`, sub: `${drafts} draf menunggu konten`, href: "/admin/katalog" },
  ];

  return (
    <div>
      <h1 className="text-[30px] font-bold tracking-tight">Dashboard</h1>
      <p className="mt-1.5 text-sm text-muted">Ringkasan toko hari ini.</p>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {cards.map((c) => (
          <Link key={c.label} href={c.href} className="glass rounded-3xl p-5 transition hover:border-line-strong">
            <p className="text-[12.5px] font-semibold text-muted">{c.label}</p>
            <p className="mt-2 break-words text-[24px] font-bold tracking-tight tabular-nums sm:text-[26px]">{c.value}</p>
            <p className="mt-1 text-[12px] text-faint">{c.sub}</p>
          </Link>
        ))}
      </div>

      <div className="glass mt-4 rounded-3xl p-5">
        <p className="text-sm font-bold">Kesehatan sinkronisasi</p>
        {lastSync ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
            <span className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${lastSync.status === "SUCCESS" ? "bg-tone-ok-bg text-ok" : lastSync.status === "FAILED" ? "bg-tone-danger-bg text-danger" : "bg-tone-warn-bg text-warn"}`}>
              {lastSync.status}
            </span>
            <span className="text-muted">
              {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(lastSync.startedAt)}
            </span>
            <Link href="/admin/katalog" className="inline-flex min-h-[34px] items-center font-semibold text-haze hover:text-fg">Buka katalog →</Link>
          </div>
        ) : (
          <p className="mt-2 text-[13px] text-muted">Belum ada sinkronisasi.</p>
        )}
        {expiredToday > 0 ? (
          <p className="mt-3 text-[12.5px] text-warn">{expiredToday} pesanan kedaluwarsa hari ini.</p>
        ) : null}
      </div>
    </div>
  );
}
