import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { rupiah } from "@/lib/format";

export default async function AdminLaporan() {
  await requireAdmin();

  const since = new Date();
  since.setDate(since.getDate() - 30);
  since.setHours(0, 0, 0, 0);

  const orders = await prisma.order.findMany({
    where: { createdAt: { gte: since }, status: { in: ["PAID", "PROCESSING", "COMPLETED", "PARTIALLY_COMPLETED", "REFUND_PENDING", "REFUNDED"] } },
    include: { items: { select: { lineTotal: true, costSnapshot: true, quantity: true, status: true } } },
  });

  // Ringkasan per hari (WIB).
  const perDay = new Map<string, { revenue: number; cost: number; count: number }>();
  for (const o of orders) {
    const day = new Intl.DateTimeFormat("id-ID", { dateStyle: "short", timeZone: "Asia/Jakarta" }).format(o.createdAt);
    const rev = o.items.reduce((n, i) => n + i.lineTotal, 0);
    const cost = o.items.reduce((n, i) => n + i.costSnapshot * i.quantity, 0);
    const row = perDay.get(day) ?? { revenue: 0, cost: 0, count: 0 };
    row.revenue += rev;
    row.cost += cost;
    row.count += 1;
    perDay.set(day, row);
  }

  const totalRevenue = orders.reduce((n, o) => n + o.items.reduce((x, i) => x + i.lineTotal, 0), 0);
  const totalCost = orders.reduce((n, o) => n + o.items.reduce((x, i) => x + i.costSnapshot * i.quantity, 0), 0);
  const problematic = await prisma.orderItem.count({ where: { status: { in: ["NEEDS_REVIEW", "OUT_OF_STOCK", "MANUAL_PENDING", "RECONCILING", "WAITING_SUPPLIER_BALANCE"] } } });

  const rows = [...perDay.entries()].reverse();

  return (
    <div>
      <h1 className="text-[30px] font-bold tracking-tight">Laporan</h1>
      <p className="mt-1.5 text-sm text-muted">30 hari terakhir. Laba dari snapshot modal saat checkout (docs/03 bagian 5.5).</p>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="glass rounded-3xl p-5">
          <p className="text-[12px] font-semibold text-muted">Pendapatan</p>
          <p className="mt-2 text-[24px] font-bold tracking-tight">{rupiah(totalRevenue)}</p>
        </div>
        <div className="glass rounded-3xl p-5">
          <p className="text-[12px] font-semibold text-muted">Modal</p>
          <p className="mt-2 text-[24px] font-bold tracking-tight">{rupiah(totalCost)}</p>
        </div>
        <div className="glass rounded-3xl p-5">
          <p className="text-[12px] font-semibold text-muted">Laba kotor</p>
          <p className="mt-2 text-[24px] font-bold tracking-tight text-ok">{rupiah(totalRevenue - totalCost)}</p>
        </div>
      </div>

      <div className="glass mt-4 rounded-3xl p-5">
        <p className="text-sm font-bold">Pesanan bermasalah aktif</p>
        <p className="mt-1.5 text-[22px] font-bold text-warn">{problematic}</p>
        <p className="mt-1 text-[11.5px] text-faint">item di antrean review — butuh keputusan admin.</p>
      </div>

      <div className="glass mt-4 overflow-x-auto rounded-3xl p-5">
        <table className="w-full text-left text-[12.5px]">
          <thead>
            <tr className="text-faint">
              <th className="pb-2 pr-3 font-semibold">Hari</th>
              <th className="pb-2 pr-3 font-semibold">Pesanan</th>
              <th className="pb-2 pr-3 font-semibold">Pendapatan</th>
              <th className="pb-2 pr-3 font-semibold">Modal</th>
              <th className="pb-2 font-semibold">Laba</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={5} className="py-3 text-faint">Belum ada penjualan.</td></tr>
            ) : rows.map(([day, r]) => (
              <tr key={day} className="border-t border-line">
                <td className="py-2 pr-3 text-soft">{day}</td>
                <td className="py-2 pr-3">{r.count}</td>
                <td className="py-2 pr-3 font-semibold">{rupiah(r.revenue)}</td>
                <td className="py-2 pr-3 text-muted">{rupiah(r.cost)}</td>
                <td className="py-2 text-ok">{rupiah(r.revenue - r.cost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
