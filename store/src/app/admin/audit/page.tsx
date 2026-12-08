import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

export default async function AdminAudit() {
  await requireAdmin();

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { actor: { select: { name: true, email: true } } },
  });

  return (
    <div>
      <h1 className="text-[30px] font-bold tracking-tight">Audit log</h1>
      <p className="mt-1.5 text-sm text-muted">200 tindakan terbaru. Hanya tambah, tidak bisa diubah.</p>

      <div className="glass mt-5 overflow-x-auto rounded-3xl p-5">
        <table className="w-full text-left text-[12.5px]">
          <thead>
            <tr className="text-faint">
              <th className="pb-2 pr-3 font-semibold">Waktu</th>
              <th className="pb-2 pr-3 font-semibold">Aktor</th>
              <th className="pb-2 pr-3 font-semibold">Aksi</th>
              <th className="pb-2 pr-3 font-semibold">Entitas</th>
              <th className="pb-2 font-semibold">Detail</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id} className="border-t border-line">
                <td className="py-2 pr-3 font-mono text-[11.5px] text-muted">
                  {new Intl.DateTimeFormat("id-ID", { dateStyle: "short", timeStyle: "medium", timeZone: "Asia/Jakarta" }).format(l.createdAt)}
                </td>
                <td className="py-2 pr-3 text-soft">{l.actor?.name ?? "sistem"}</td>
                <td className="py-2 pr-3 font-semibold text-fg">{l.action}</td>
                <td className="py-2 pr-3 font-mono text-[11.5px] text-muted">
                  {l.entityType}:{l.entityId.slice(0, 12)}
                </td>
                <td className="py-2 font-mono text-[11px] text-faint">
                  {JSON.stringify(l.after ?? l.before ?? "").slice(0, 90)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
