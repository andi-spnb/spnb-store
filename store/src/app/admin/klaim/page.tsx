import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { rupiah } from "@/lib/format";
import { setClaimStatus } from "../actions";

export default async function AdminKlaim() {
  const admin = await requireAdmin();
  const isOwner = admin.user.role === "OWNER";

  const claims = await prisma.warrantyClaim.findMany({
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    include: {
      orderItem: { include: { order: { include: { user: { select: { email: true } } } } } },
      user: { select: { email: true } },
    },
  });

  return (
    <div>
      <h1 className="text-[30px] font-bold tracking-tight">Klaim garansi</h1>
      <p className="mt-1.5 text-sm text-muted">{claims.length} klaim. Setujui ganti akun / refund (OWNER), atau tolak.</p>

      <div className="mt-5 space-y-3">
        {claims.length === 0 ? <p className="text-[13px] text-faint">Belum ada klaim.</p> : claims.map((c) => (
          <div key={c.id} className="glass rounded-2xl p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13.5px] font-semibold">
                <span className="font-mono text-haze">{c.orderItem.order.orderNo}</span> · {c.orderItem.titleSnapshot} · {rupiah(c.orderItem.lineTotal)}
              </p>
              <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-soft">{c.status}</span>
            </div>
            <p className="mt-1 text-[12px] text-muted">
              dari {c.user.email} · {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(c.createdAt)}
            </p>
            <p className="mt-2 rounded-xl border border-line bg-surface p-3 text-[12.5px] leading-relaxed text-soft">{c.reason}</p>
            {c.adminNote ? <p className="mt-1.5 text-[11.5px] text-faint">Catatan admin: {c.adminNote}</p> : null}

            {c.status === "OPEN" ? (
              <form action={setClaimStatus} className="mt-3 flex flex-wrap items-center gap-2">
                <input suppressHydrationWarning type="hidden" name="claimId" value={c.id} />
                <select suppressHydrationWarning name="status" className="field h-10 w-[190px] text-[12.5px]">
                  <option value="APPROVED_REPLACEMENT" className="bg-surface-solid">Setujui ganti akun</option>
                  {isOwner ? <option value="APPROVED_REFUND" className="bg-surface-solid">Setujui refund</option> : null}
                  <option value="REJECTED" className="bg-surface-solid">Tolak</option>
                  <option value="CLOSED" className="bg-surface-solid">Tutup</option>
                </select>
                <input suppressHydrationWarning name="note" placeholder="Catatan keputusan" className="field h-10 flex-1 text-[12.5px]" />
                <button suppressHydrationWarning type="submit" className="btn-ghost h-10 px-3.5 text-[12.5px]">Terapkan</button>
              </form>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
