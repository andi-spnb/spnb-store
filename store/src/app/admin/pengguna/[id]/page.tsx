import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { AdminCredentialReveal } from "@/components/AdminCredentialReveal";
import { prisma } from "@/lib/prisma";
import { rupiah } from "@/lib/format";

// Riwayat pembelian per pelanggan (8 Des 2026): satu halaman untuk menelusuri
// semua pesanan, item, dan akun yang sudah dikirim, tanpa membuka pesanan satu
// per satu. Kredensial tetap terenkripsi; teks akun hanya terbuka lewat halaman
// pesanan (D-70) dan setiap pembukaan tercatat di audit.

const ORDER_LABEL: Record<string, string> = {
  PENDING_PAYMENT: "Menunggu bayar",
  PAID: "Dibayar",
  PROCESSING: "Diproses",
  COMPLETED: "Selesai",
  PARTIALLY_COMPLETED: "Sebagian",
  PAYMENT_EXPIRED: "Kedaluwarsa",
  PAYMENT_FAILED: "Gagal",
  CANCELLED: "Dibatalkan",
  REFUND_PENDING: "Refund",
  REFUNDED: "Direfund",
};

const ITEM_LABEL: Record<string, string> = {
  AWAITING_PAYMENT: "Menunggu bayar",
  QUEUED: "Antre",
  SENDING: "Dikirim",
  DELIVERED: "Terkirim",
  OUT_OF_STOCK: "Stok habis",
  WAITING_SUPPLIER_BALANCE: "Tunggu saldo",
  RETRY_WAIT: "Coba ulang",
  RECONCILING: "Rekonsiliasi",
  NEEDS_REVIEW: "Perlu pemeriksaan",
  MANUAL_PENDING: "Proses manual",
  REFUND_PENDING: "Refund",
  REFUNDED: "Direfund",
};

const tanggal = (date: Date | null) =>
  date ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(date) : "—";

const hari = (date: Date | null) =>
  date ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" }).format(date) : "—";

export default async function AdminPenggunaDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;

  const user = await prisma.user.findUnique({
    where: { id },
    include: {
      orders: {
        orderBy: { createdAt: "desc" },
        take: 100,
        include: {
          items: {
            orderBy: { createdAt: "asc" },
            include: { deliveredCredentials: { select: { position: true, revealedCount: true } } },
          },
        },
      },
    },
  });
  if (!user) notFound();

  const orders = user.orders;
  const lunas = orders.filter((o) => ["PAID", "PROCESSING", "COMPLETED", "PARTIALLY_COMPLETED"].includes(o.status));
  const totalBelanja = lunas.reduce((n, o) => n + o.total, 0);
  const belumSelesai = orders.filter((o) =>
    ["PENDING_PAYMENT", "PAID", "PROCESSING", "PARTIALLY_COMPLETED"].includes(o.status),
  ).length;

  type Akun = {
    itemId: string;
    orderNo: string;
    orderId: string;
    title: string;
    variant: string;
    deliveredAt: Date | null;
    warranty: Date | null;
    jumlah: number;
    dibuka: number;
  };
  const akun: Akun[] = orders.flatMap((o) =>
    o.items
      .filter((i) => i.deliveredCredentials.length > 0)
      .map((i) => ({
        itemId: i.id,
        orderNo: o.orderNo,
        orderId: o.id,
        title: i.titleSnapshot,
        variant: i.variantSnapshot,
        deliveredAt: i.deliveredAt,
        warranty: i.warrantyExpiresAt,
        jumlah: i.deliveredCredentials.length,
        dibuka: i.deliveredCredentials.reduce((n, c) => n + c.revealedCount, 0),
      })),
  );

  return (
    <div>
      <Link href="/admin/pengguna" className="text-[13px] font-semibold text-haze hover:text-fg">
        ← Pengguna
      </Link>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-[28px] font-bold tracking-tight">{user.name}</h1>
        <span className="rounded-full border border-line px-2.5 py-1 text-[11.5px] font-semibold text-muted">{user.role}</span>
        {user.status === "SUSPENDED" ? (
          <span className="rounded-full bg-tone-danger-bg px-2.5 py-1 text-[11.5px] font-semibold text-danger">Ditangguhkan</span>
        ) : null}
      </div>
      <p className="mt-1 text-[13px] text-muted">
        {user.email} · {user.phoneE164 ?? "tanpa nomor"} · {user.emailVerified ? "terverifikasi" : "belum verifikasi"} · daftar {hari(user.createdAt)}
      </p>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Pesanan", value: String(orders.length) },
          { label: "Lunas", value: String(lunas.length) },
          { label: "Total belanja", value: rupiah(totalBelanja) },
          { label: "Belum selesai", value: String(belumSelesai) },
        ].map((c) => (
          <div key={c.label} className="glass rounded-2xl p-4">
            <p className="text-[11.5px] font-semibold text-muted">{c.label}</p>
            <p className="mt-1.5 break-words text-[20px] font-bold tabular-nums">{c.value}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-7 text-[17px] font-bold">Riwayat pesanan</h2>
      {orders.length === 0 ? (
        <p className="mt-2 rounded-2xl border border-dashed border-line px-4 py-8 text-center text-[13px] text-muted">
          Pelanggan ini belum pernah memesan.
        </p>
      ) : (
        <div className="mt-3 space-y-2.5">
          {orders.map((o) => (
            <div key={o.id} className="glass rounded-2xl p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="min-w-0">
                  <Link href={`/admin/pesanan/${o.id}`} className="font-mono text-[13.5px] font-bold text-haze hover:text-fg">
                    {o.orderNo}
                  </Link>
                  <span className="ml-2 text-[11.5px] text-faint">{tanggal(o.createdAt)}</span>
                </div>
                <div className="text-right">
                  <p className="text-[13px] font-bold">{rupiah(o.total)}</p>
                  <p className="text-[11.5px] text-muted">{ORDER_LABEL[o.status] ?? o.status}</p>
                </div>
              </div>

              <ul className="mt-2.5 space-y-1.5 border-t border-line pt-2.5">
                {o.items.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-[12.5px]">
                    <span className="min-w-0">
                      <span className="font-semibold text-soft">{i.variantSnapshot}</span>
                      <span className="text-muted"> × {i.quantity}</span>
                      {i.deliveredCredentials.length > 0 ? (
                        <span className="ml-1.5 text-ok">{i.deliveredCredentials.length} akun terkirim</span>
                      ) : null}
                    </span>
                    <span className="flex items-center gap-3 text-[11.5px] text-muted">
                      {i.warrantyExpiresAt ? <span>garansi s.d. {hari(i.warrantyExpiresAt)}</span> : null}
                      <span className={i.status === "DELIVERED" ? "font-semibold text-ok" : i.status === "NEEDS_REVIEW" ? "font-semibold text-warn" : ""}>
                        {ITEM_LABEL[i.status] ?? i.status}
                      </span>
                    </span>
                    {i.deliveredCredentials.length > 0 ? (
                      <div className="basis-full">
                        <AdminCredentialReveal itemId={i.id} count={i.deliveredCredentials.length} />
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      <h2 className="mt-7 text-[17px] font-bold">Akun yang sudah dikirim</h2>
      <p className="mt-1 text-[12.5px] text-muted">
        Teks akun tetap terenkripsi dan hanya terbuka lewat tombol Tampilkan; setiap pembukaan tercatat di audit.
      </p>
      {akun.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-dashed border-line px-4 py-6 text-center text-[13px] text-muted">
          Belum ada akun terkirim.
        </p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {akun.map((a, index) => (
            <li key={`${a.orderId}-${index}`} className="glass rounded-2xl p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className="text-[13.5px] font-semibold text-soft">{a.title}</p>
                <Link href={`/admin/pesanan/${a.orderId}`} className="font-mono text-[12px] text-haze hover:text-fg">
                  {a.orderNo}
                </Link>
              </div>
              <p className="mt-1 text-[12px] text-muted">
                {a.variant} · dikirim {tanggal(a.deliveredAt)} · garansi s.d. {hari(a.warranty)}
              </p>
              <p className="mt-0.5 text-[12px] text-muted">
                {a.jumlah} akun · dibuka {a.dibuka}×
              </p>
              <AdminCredentialReveal itemId={a.itemId} count={a.jumlah} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
