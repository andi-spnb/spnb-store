import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { rupiah } from "@/lib/format";
import { setOrderItemStatus } from "../../actions";

export default async function AdminPesananDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      user: { select: { name: true, email: true, phoneE164: true } },
      items: { include: { variant: { include: { product: true } } } },
      payments: { orderBy: { createdAt: "desc" } },
      events: { orderBy: { createdAt: "asc" }, take: 30 },
    },
  });
  if (!order) notFound();

  return (
    <div>
      <Link href="/admin/pesanan" className="text-[13px] font-semibold text-haze hover:text-fg">← Pesanan</Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="font-mono text-[24px] font-bold">{order.orderNo}</h1>
        <span className="rounded-full border border-line px-2.5 py-1 text-[11.5px] font-semibold text-muted">{order.status}</span>
      </div>
      <p className="mt-1 text-[12.5px] text-muted">
        {order.user.name} · {order.user.email} · WA {order.user.phoneE164 ?? "-"} · total {rupiah(order.total)}
      </p>

      <div className="mt-5 space-y-3">
        {order.items.map((item) => (
          <div key={item.id} className="glass rounded-2xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[14px] font-bold">
                {item.titleSnapshot} · {item.variantSnapshot} × {item.quantity}
              </p>
              <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-soft">{item.status}</span>
            </div>
            <p className="mt-1 text-[11.5px] text-muted">
              jual {rupiah(item.unitPrice)} · modal {rupiah(item.costSnapshot)} · supplier: {item.supplierVariationNameSnapshot}
            </p>
            <form action={setOrderItemStatus} className="mt-3 flex flex-wrap items-center gap-2">
              <input suppressHydrationWarning type="hidden" name="itemId" value={item.id} />
              <select suppressHydrationWarning name="status" className="field h-10 w-[170px] text-[12.5px]">
                <option value="MANUAL_PENDING" className="bg-surface-solid">Proses manual</option>
                <option value="DELIVERED" className="bg-surface-solid">Tandai terkirim</option>
                <option value="NEEDS_REVIEW" className="bg-surface-solid">Perlu review</option>
                <option value="REFUND_PENDING" className="bg-surface-solid">Refund (OWNER)</option>
              </select>
              <input suppressHydrationWarning name="note" placeholder="Catatan" className="field h-10 flex-1 text-[12.5px]" />
              <textarea suppressHydrationWarning name="credentials" rows={2} placeholder="Kredensial manual (satu per baris, mis. email|password) — terenkripsi" className="field h-auto w-full py-2 text-[12px]" />
              <button suppressHydrationWarning type="submit" className="btn-ghost h-10 px-3.5 text-[12.5px]">Terapkan</button>
            </form>
          </div>
        ))}
      </div>

      <div className="glass mt-5 rounded-3xl p-5">
        <p className="text-sm font-bold">Riwayat kejadian</p>
        <ul className="mt-2.5 space-y-1.5 text-[12px] text-muted">
          {order.events.map((e) => (
            <li key={e.id}>
              <span className="font-mono">{new Intl.DateTimeFormat("id-ID", { dateStyle: "short", timeStyle: "medium", timeZone: "Asia/Jakarta" }).format(e.createdAt)}</span>{" "}
              {e.type}
              {e.toStatus ? ` → ${e.toStatus}` : ""}
              {e.note ? ` · ${e.note}` : ""}
              {e.actorId ? ` · oleh ${e.actorId.slice(0, 8)}` : ""}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
