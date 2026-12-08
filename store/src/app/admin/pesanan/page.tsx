import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { rupiah } from "@/lib/format";

const LABELS: Record<string, string> = {
  PENDING_PAYMENT: "Menunggu bayar",
  PAID: "Diproses",
  COMPLETED: "Selesai",
  PARTIALLY_COMPLETED: "Sebagian",
  PAYMENT_EXPIRED: "Kedaluwarsa",
  PAYMENT_FAILED: "Gagal",
  REFUND_PENDING: "Refund",
  REFUNDED: "Direfund",
};

export default async function AdminPesanan({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string }>;
}) {
  await requireAdmin();
  const { status, q } = await searchParams;
  const cari = q?.trim() ?? "";

  const orders = await prisma.order.findMany({
    where: {
      ...(status ? { status: status as never } : {}),
      ...(cari
        ? {
            OR: [
              { orderNo: { contains: cari, mode: "insensitive" as const } },
              { user: { email: { contains: cari, mode: "insensitive" as const } } },
              { user: { name: { contains: cari, mode: "insensitive" as const } } },
              { items: { some: { titleSnapshot: { contains: cari, mode: "insensitive" as const } } } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { user: { select: { email: true, name: true } }, items: { select: { id: true } } },
  });

  return (
    <div>
      <h1 className="text-[30px] font-bold tracking-tight">Pesanan</h1>
      <p className="mt-1.5 text-sm text-muted">
        {orders.length} pesanan{status ? ` (status: ${status})` : ""}{cari ? ` untuk "${cari}"` : ""}.
      </p>

      <form action="/admin/pesanan" className="mt-4 flex max-w-[440px] items-center gap-2 rounded-full border border-line-strong bg-surface p-1.5 pl-4">
        {status ? <input type="hidden" name="status" value={status} /> : null}
        <input
          suppressHydrationWarning
          name="q"
          defaultValue={cari}
          placeholder="Cari no. pesanan, email, nama, atau produk…"
          aria-label="Cari pesanan"
          className="w-full bg-transparent text-[13px] outline-none placeholder:text-faint"
        />
        <button suppressHydrationWarning type="submit" className="btn-primary h-9 shrink-0 px-4 text-[12.5px]">
          Cari
        </button>
      </form>

      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={`/admin/pesanan${cari ? `?q=${encodeURIComponent(cari)}` : ""}`} className={`rounded-full px-3 py-1.5 text-[12px] font-semibold ${!status ? "bg-btn text-btn-fg" : "border border-line text-muted"}`}>
          Semua
        </Link>
        {Object.entries(LABELS).map(([key, label]) => (
          <Link key={key} href={`/admin/pesanan?status=${key}${cari ? `&q=${encodeURIComponent(cari)}` : ""}`} className={`rounded-full px-3 py-1.5 text-[12px] font-semibold ${status === key ? "bg-btn text-btn-fg" : "border border-line text-muted"}`}>
            {label}
          </Link>
        ))}
      </div>

      <div className="mt-5 space-y-2.5">
        {orders.map((o) => (
          <Link key={o.id} href={`/admin/pesanan/${o.id}`} className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3.5 hover:border-line-strong">
            <div className="min-w-0">
              <p className="font-mono text-[13.5px] font-bold">{o.orderNo}</p>
              <p className="text-[11.5px] text-muted">
                {o.user.name} ({o.user.email}) · {o.items.length} item · {new Intl.DateTimeFormat("id-ID", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(o.createdAt)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[13.5px] font-bold">{rupiah(o.total)}</p>
              <p className="text-[11.5px] text-muted">{LABELS[o.status] ?? o.status}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
