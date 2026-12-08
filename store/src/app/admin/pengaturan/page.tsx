import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { saveSetting } from "../actions";

export default async function AdminPengaturan() {
  const admin = await requireAdmin();
  const isOwner = admin.user.role === "OWNER";

  const settings = await prisma.appSetting.findMany({ orderBy: { key: "asc" } });

  return (
    <div>
      <h1 className="text-[30px] font-bold tracking-tight">Pengaturan</h1>
      <p className="mt-1.5 text-sm text-muted">Parameter sistem (app_settings). Hanya OWNER yang bisa mengubah.</p>

      <div className="mt-6 space-y-2.5">
        {settings.map((s) => (
          <form key={s.key} action={saveSetting} className="glass flex flex-wrap items-end gap-3 rounded-2xl p-4">
            <input suppressHydrationWarning type="hidden" name="key" value={s.key} />
            <p className="w-[220px] font-mono text-[13px] font-semibold">{s.key}</p>
            <input suppressHydrationWarning
              name="value"
              defaultValue={typeof s.value === "object" ? JSON.stringify(s.value) : String(s.value)}
              className="field h-10 min-w-[180px] flex-1 font-mono text-[12.5px]"
              disabled={!isOwner}
            />
            {isOwner ? <button suppressHydrationWarning type="submit" className="btn-ghost h-10 px-3.5 text-[12.5px]">Simpan</button> : null}
          </form>
        ))}
      </div>
    </div>
  );
}
