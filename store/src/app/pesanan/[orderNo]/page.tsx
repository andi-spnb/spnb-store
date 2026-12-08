import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rupiah } from "@/lib/format";
import { ClaimForm, OrderItems } from "@/components/OrderItems";
import { LABELS } from "../page";

export const metadata: Metadata = { title: "Detail pesanan", robots: { index: false, follow: false } };

export default async function DetailPesananPage({ params }: { params: Promise<{ orderNo: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/masuk");
  const { orderNo } = await params;

  const order = await prisma.order.findUnique({
    where: { orderNo },
    include: {
      items: { include: { variant: { include: { product: true } }, deliveredCredentials: true } },
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
  if (!order || order.userId !== session.user.id) redirect("/pesanan");

  const meta = LABELS[order.status] ?? { label: order.status, cls: "text-muted" };
  const paid = order.paidAt != null;

  const items = order.items.map((i) => ({
    id: i.id,
    title: i.titleSnapshot,
    variant: i.variantSnapshot,
    qty: i.quantity,
    unitPrice: i.unitPrice,
    status: i.status,
    credentialCount: i.deliveredCredentials.length,
    warrantyDays: i.variant?.product.warrantyDays ?? null,
  }));

  return (
    <div className="mx-auto max-w-[1000px] px-5 py-8 md:px-10 md:py-12">
      <Link href="/pesanan" className="text-[13px] font-semibold text-haze hover:text-fg">
        ← Semua pesanan
      </Link>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="font-mono text-[26px] font-bold tracking-tight">{order.orderNo}</h1>
        <span className={`rounded-full border border-line bg-surface px-3 py-1 text-[12px] font-semibold ${meta.cls}`}>• {meta.label}</span>
      </div>
      <p className="mt-1.5 text-[13px] text-muted">
        {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(order.createdAt)}
        {" · "}
        {paid ? `Dibayar ${new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(order.paidAt!)}` : "Belum dibayar"}
      </p>

      {!paid && order.status === "PENDING_PAYMENT" && order.payments[0]?.qrContent ? (
        <Link href={`/pesan/${order.orderNo}`} className="btn-primary mt-5 h-11 px-6 text-sm">
          Bayar sekarang
        </Link>
      ) : null}

      <div className="mt-6 grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-3.5">
          <OrderItems orderNo={order.orderNo} items={items} />
        </div>
        <aside className="glass sticky top-24 space-y-4 rounded-3xl p-6">
          <p className="text-base font-bold">Ringkasan</p>
          <div className="flex justify-between text-[13px]">
            <span className="text-muted">Subtotal</span>
            <span className="font-semibold">{rupiah(order.subtotal)}</span>
          </div>
          <div className="flex justify-between text-[13px]">
            <span className="text-muted">Biaya QRIS (0,7%)</span>
            <span className="font-semibold text-haze">Sudah termasuk</span>
          </div>
          <div className="flex items-center justify-between border-t border-line pt-4">
            <span className="text-sm font-semibold text-fg">Total</span>
            <span className="text-[22px] font-bold tracking-tight">{rupiah(order.total)}</span>
          </div>
          <p className="text-[11.5px] leading-relaxed text-faint">
            Metode: QRIS DOKU. Status diperbarui otomatis; kredensial tampil di sini begitu item terkirim.
          </p>
        </aside>
      </div>

      <div className="mt-6 max-w-[640px]">
        <ClaimForm orderNo={order.orderNo} items={items} />
      </div>
    </div>
  );
}
