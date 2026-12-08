import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rupiah } from "@/lib/format";

export const metadata: Metadata = { title: "Pesanan", robots: { index: false, follow: false } };

export const LABELS: Record<string, { label: string; cls: string }> = {
  PENDING_PAYMENT: { label: "Menunggu pembayaran", cls: "text-warn" },
  PAID: { label: "Diproses", cls: "text-haze" },
  PROCESSING: { label: "Diproses", cls: "text-haze" },
  COMPLETED: { label: "Selesai", cls: "text-ok" },
  PARTIALLY_COMPLETED: { label: "Sebagian terkirim", cls: "text-warn" },
  PAYMENT_EXPIRED: { label: "Kedaluwarsa", cls: "text-faint" },
  PAYMENT_FAILED: { label: "Gagal", cls: "text-danger" },
  CANCELLED: { label: "Dibatalkan", cls: "text-faint" },
  REFUND_PENDING: { label: "Refund diproses", cls: "text-warn" },
  REFUNDED: { label: "Direfund", cls: "text-faint" },
};

function tanggal(d: Date) {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(d);
}

export default async function PesananPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/masuk?next=/pesanan");
  const { status, q } = await searchParams;

  const orders = await prisma.order.findMany({
    where: {
      userId: session.user.id,
      ...(status ? { status: status as never } : {}),
      ...(q ? { orderNo: { contains: q.toUpperCase() } } : {}),
    },
    orderBy: { createdAt: "desc" },
    include: { items: { select: { id: true } } },
  });

  return (
    <div className="mx-auto max-w-[1000px] px-5 py-8 md:px-10 md:py-12">
      <h1 className="text-[34px] font-bold tracking-tight">Pesanan</h1>
      <p className="mt-1.5 text-sm text-muted">Riwayat pesanan dan status pengiriman.</p>

      {orders.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-line px-6 py-14 text-center">
          <p className="text-[15px] font-semibold">Belum ada pesanan.</p>
          <p className="mt-1.5 text-[13px] text-muted">Produk yang kamu beli akan tampil di sini.</p>
          <Link href="/katalog" className="btn-primary mt-5 h-11 px-6 text-sm">
            Mulai belanja
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {orders.map((o) => {
            const meta = LABELS[o.status] ?? { label: o.status, cls: "text-muted" };
            return (
              <Link
                key={o.id}
                href={`/pesanan/${o.orderNo}`}
                className="glass flex items-center justify-between gap-4 rounded-2xl px-5 py-4 transition hover:border-line-strong"
              >
                <div className="min-w-0">
                  <p className="font-mono text-[14.5px] font-bold">{o.orderNo}</p>
                  <p className="mt-0.5 text-[12px] text-muted">
                    {tanggal(o.createdAt)} · {o.items.length} item
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[14px] font-bold">{rupiah(o.total)}</p>
                  <p className={`mt-0.5 text-[12px] font-semibold ${meta.cls}`}>{meta.label}</p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
