import Link from "next/link";
import { requireOwner } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { setUserRole, setUserStatus } from "../actions";

export default async function AdminPengguna() {
  await requireOwner();

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { orders: true } } },
  });

  return (
    <div>
      <h1 className="text-[30px] font-bold tracking-tight">Pengguna</h1>
      <p className="mt-1.5 text-sm text-muted">{users.length} akun. Peran mengatur akses panel admin (RBAC).</p>

      <div className="mt-5 space-y-2.5">
        {users.map((u) => (
          <div key={u.id} className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3.5">
            <div className="min-w-0">
              <p className="text-[13.5px] font-semibold">
                <Link href={`/admin/pengguna/${u.id}`} className="hover:text-haze">
                  {u.name}
                </Link>{" "}
                {u.status === "SUSPENDED" ? <span className="ml-1 rounded-full bg-[#33201F] px-2 py-0.5 text-[10.5px] text-danger">DITANGGUHKAN</span> : null}
              </p>
              <p className="text-[11.5px] text-muted">
                {u.email} ·{" "}
                <Link href={`/admin/pengguna/${u.id}`} className="font-semibold text-haze hover:text-fg">
                  {u._count.orders} pesanan
                </Link>{" "}
                · {u.emailVerified ? "terverifikasi" : "belum verifikasi"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <form action={setUserRole} className="flex items-center gap-2">
                <input suppressHydrationWarning type="hidden" name="userId" value={u.id} />
                <select suppressHydrationWarning name="role" defaultValue={u.role} className="field h-9 w-[120px] text-[12px]">
                  <option value="CUSTOMER" className="bg-surface-solid">CUSTOMER</option>
                  <option value="STAFF" className="bg-surface-solid">STAFF</option>
                  <option value="OWNER" className="bg-surface-solid">OWNER</option>
                </select>
                <button suppressHydrationWarning type="submit" className="btn-ghost h-9 px-3 text-[11.5px]">Peran</button>
              </form>
              <form action={setUserStatus}>
                <input suppressHydrationWarning type="hidden" name="userId" value={u.id} />
                <input suppressHydrationWarning type="hidden" name="status" value={u.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE"} />
                <button suppressHydrationWarning type="submit" className="text-[11.5px] font-semibold text-danger hover:underline">
                  {u.status === "ACTIVE" ? "Tangguhkan" : "Aktifkan"}
                </button>
              </form>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
