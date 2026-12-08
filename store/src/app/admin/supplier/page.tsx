import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { pollSupplierBalance, syncCatalogNow } from "../actions";
import { rupiah } from "@/lib/format";

export default async function AdminSupplier() {
  await requireAdmin();

  const [snapshots, reserved, lastSync, runs] = await Promise.all([
    prisma.supplierBalanceSnapshot.findMany({ orderBy: { observedAt: "desc" }, take: 10 }),
    prisma.orderItem.findMany({
      where: { status: { in: ["QUEUED", "RETRY_WAIT", "SENDING", "WAITING_SUPPLIER_BALANCE", "RECONCILING"] } },
      select: { costSnapshot: true, quantity: true, order: { select: { orderNo: true } } },
    }),
    prisma.syncRun.findFirst({ where: { type: "catalog" }, orderBy: { startedAt: "desc" } }),
    prisma.syncRun.findMany({ where: { type: "catalog" }, orderBy: { startedAt: "desc" }, take: 5 }),
  ]);

  const balance = snapshots[0]?.balance ?? 0;
  const reservedTotal = reserved.reduce((n, i) => n + i.costSnapshot * i.quantity, 0);
  const available = balance - reservedTotal;

  return (
    <div>
      <h1 className="text-[30px] font-bold tracking-tight">Supplier</h1>
      <p className="mt-1.5 text-sm text-muted">Saldo Premiumisme dan kesehatan sinkronisasi katalog.</p>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="glass rounded-3xl p-5">
          <p className="text-[12px] font-semibold text-muted">Saldo terakhir</p>
          <p className="mt-2 text-[24px] font-bold tracking-tight">{rupiah(balance)}</p>
        </div>
        <div className="glass rounded-3xl p-5">
          <p className="text-[12px] font-semibold text-muted">Modal terreserved</p>
          <p className="mt-2 text-[24px] font-bold tracking-tight">{rupiah(reservedTotal)}</p>
          <p className="mt-1 text-[11px] text-faint">{reserved.length} item belum final</p>
        </div>
        <div className="glass rounded-3xl p-5">
          <p className="text-[12px] font-semibold text-muted">Saldo tersedia</p>
          <p className="mt-2 text-[24px] font-bold tracking-tight">{rupiah(available)}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2.5">
        <form action={pollSupplierBalance}>
          <button suppressHydrationWarning type="submit" className="btn-primary h-10 px-4 text-[13px]">Tarik saldo sekarang</button>
        </form>
        <form action={syncCatalogNow}>
          <button suppressHydrationWarning type="submit" className="btn-ghost h-10 px-4 text-[13px]">Sinkron katalog</button>
        </form>
      </div>

      <div className="glass mt-6 rounded-3xl p-5">
        <p className="text-sm font-bold">Riwayat saldo</p>
        <ul className="mt-2.5 space-y-1.5 text-[12.5px] text-muted">
          {snapshots.length === 0 ? <li className="text-faint">Belum ada snapshot.</li> : snapshots.map((s) => (
            <li key={s.id}>
              <span className="font-mono">{rupiah(s.balance)}</span> · {s.source} ·{" "}
              {new Intl.DateTimeFormat("id-ID", { dateStyle: "short", timeStyle: "medium", timeZone: "Asia/Jakarta" }).format(s.observedAt)}
            </li>
          ))}
        </ul>
      </div>

      <div className="glass mt-4 rounded-3xl p-5">
        <p className="text-sm font-bold">Riwayat sinkronisasi</p>
        <ul className="mt-2.5 space-y-1.5 text-[12.5px] text-muted">
          {runs.map((r) => (
            <li key={r.id}>
              <span className={`font-semibold ${r.status === "SUCCESS" ? "text-ok" : r.status === "FAILED" ? "text-danger" : "text-warn"}`}>{r.status}</span>{" "}
              · {new Intl.DateTimeFormat("id-ID", { dateStyle: "short", timeStyle: "medium", timeZone: "Asia/Jakarta" }).format(r.startedAt)}
              {r.summary ? ` · ${JSON.stringify(r.summary).slice(0, 120)}` : ""}
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-4 text-[11.5px] leading-relaxed text-faint">
        Top-up saldo supplier (QRIS) menyusul saat kunci Premiumisme live tersedia (docs/02 bagian 6).
      </p>
    </div>
  );
}
