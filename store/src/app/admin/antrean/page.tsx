import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { rupiah } from "@/lib/format";
import { resolvePaymentMismatch, retryOrderItem, setOrderItemStatus } from "../actions";

export default async function AdminAntrean() {
  await requireAdmin();

  const [items, mismatch] = await Promise.all([
    prisma.orderItem.findMany({
      where: { status: { in: ["NEEDS_REVIEW", "OUT_OF_STOCK", "MANUAL_PENDING", "RECONCILING", "WAITING_SUPPLIER_BALANCE", "RETRY_WAIT"] } },
      include: { order: { include: { user: { select: { email: true } } } }, variant: { include: { product: true } } },
      orderBy: { updatedAt: "asc" },
    }),
    prisma.payment.findMany({
      where: { status: "MISMATCH" },
      include: { order: { include: { user: { select: { email: true } } } } },
    }),
  ]);

  return (
    <div>
      <h1 className="text-[30px] font-bold tracking-tight">Antrean review</h1>
      <p className="mt-1.5 text-sm text-muted">Item dan pembayaran yang butuh keputusan admin.</p>

      <p className="mt-6 text-sm font-bold">Pembayaran tidak cocok ({mismatch.length})</p>
      <div className="mt-2.5 space-y-2.5">
        {mismatch.length === 0 ? <p className="text-[13px] text-faint">Tidak ada.</p> : mismatch.map((p) => (
          <div key={p.id} className="glass rounded-2xl p-4">
            <p className="text-[13.5px] font-semibold font-mono">{p.order.orderNo}</p>
            <p className="mt-0.5 text-[12px] text-muted">
              {p.order.user.email} · tagihan {rupiah(p.amount)} · status {p.status}
            </p>
            <form action={resolvePaymentMismatch} className="mt-2.5 flex flex-wrap items-center gap-2">
              <input suppressHydrationWarning type="hidden" name="paymentId" value={p.id} />
              <select suppressHydrationWarning name="decision" className="field h-10 w-[190px] text-[12.5px]">
                <option value="mark-paid" className="bg-surface-solid">Dana masuk: lanjutkan</option>
                <option value="refund" className="bg-surface-solid">Tandai gagal (refund manual)</option>
              </select>
              <button suppressHydrationWarning type="submit" className="btn-ghost h-10 px-3.5 text-[12.5px]">Terapkan</button>
            </form>
          </div>
        ))}
      </div>

      <p className="mt-6 text-sm font-bold">Item bermasalah ({items.length})</p>
      <div className="mt-2.5 space-y-2.5">
        {items.length === 0 ? <p className="text-[13px] text-faint">Tidak ada.</p> : items.map((i) => (
          <div key={i.id} className="glass rounded-2xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13.5px] font-semibold">
                <Link href={`/admin/pesanan/${i.orderId}`} className="font-mono text-haze hover:text-fg">{i.order.orderNo}</Link>
                {" · "}{i.titleSnapshot} · {i.variantSnapshot} × {i.quantity}
              </p>
              <span className="rounded-full bg-[#2E2A16] px-2.5 py-1 text-[11px] font-semibold text-warn">{i.status}</span>
            </div>
            <p className="mt-1 text-[11.5px] text-muted">
              {i.order.user.email} · supplier {i.supplierVariationNameSnapshot} · modal {rupiah(i.costSnapshot)}
            </p>
            <form action={retryOrderItem} className="mt-2.5">
              <input suppressHydrationWarning type="hidden" name="itemId" value={i.id} />
              <button suppressHydrationWarning type="submit" className="btn-primary h-10 px-4 text-[12.5px]">
                Coba lagi
              </button>
            </form>
            <form action={setOrderItemStatus} className="mt-2.5 flex flex-wrap items-center gap-2">
              <input suppressHydrationWarning type="hidden" name="itemId" value={i.id} />
              <select suppressHydrationWarning name="status" className="field h-10 w-[170px] text-[12.5px]">
                <option value="MANUAL_PENDING" className="bg-surface-solid">Proses manual</option>
                <option value="DELIVERED" className="bg-surface-solid">Kirim manual (kredensial dibuat admin)</option>
                <option value="NEEDS_REVIEW" className="bg-surface-solid">Tetap review</option>
                <option value="REFUND_PENDING" className="bg-surface-solid">Refund (OWNER)</option>
              </select>
              <input suppressHydrationWarning name="note" placeholder="Catatan" className="field h-10 flex-1 text-[12.5px]" />
              <textarea suppressHydrationWarning name="credentials" rows={2} placeholder="Kredensial manual (satu per baris, mis. email|password) — terenkripsi" className="field h-auto w-full py-2 text-[12px]" />
              <button suppressHydrationWarning type="submit" className="btn-ghost h-10 px-3.5 text-[12.5px]">Terapkan</button>
            </form>
          </div>
        ))}
      </div>
    </div>
  );
}
