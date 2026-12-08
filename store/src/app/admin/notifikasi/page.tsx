import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { resendVerificationEmail } from "../actions";
import { WaPanel } from "@/components/admin/WaPanel";

// Panel notifikasi (8 Des 2026): WhatsApp gateway (status, QR, kirim tes) dan
// log email transaksional, termasuk alasan kegagalannya (mis. domain Resend
// belum diverifikasi), plus tombol kirim ulang verifikasi per akun.

const WAKTU = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

const STATUS_EMAIL: Record<string, { label: string; tone: string }> = {
  SENT: { label: "Terkirim", tone: "text-ok" },
  FAILED: { label: "Gagal", tone: "text-danger" },
  SKIPPED: { label: "Dilewati", tone: "text-warn" },
};

const TEMPLATE_EMAIL: Record<string, string> = {
  verification: "Verifikasi email",
  reset_password: "Atur ulang kata sandi",
  email: "Email",
};

export default async function AdminNotifikasi() {
  await requireAdmin();

  const [logs, belumVerifikasi] = await Promise.all([
    prisma.emailLog.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.user.findMany({
      where: { emailVerified: false },
      select: { email: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  return (
    <div>
      <h1 className="text-[30px] font-bold tracking-tight">Notifikasi</h1>
      <p className="mt-1.5 text-sm text-muted">Status WhatsApp gateway, log email, dan kirim ulang verifikasi.</p>

      <div className="mt-5">
        <WaPanel />
      </div>

      <h2 className="mt-7 text-[17px] font-bold">Email</h2>
      {belumVerifikasi.length > 0 ? (
        <div className="glass mt-3 rounded-2xl p-4">
          <p className="text-[12.5px] font-semibold text-soft">Akun yang belum verifikasi email</p>
          <ul className="mt-2 space-y-1.5">
            {belumVerifikasi.map((u) => (
              <li key={u.email} className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                <span className="min-w-0 truncate text-muted">{u.email}</span>
                <form action={resendVerificationEmail}>
                  <input suppressHydrationWarning type="hidden" name="email" value={u.email} />
                  <button suppressHydrationWarning type="submit" className="text-[11.5px] font-semibold text-haze hover:text-fg">
                    Kirim ulang verifikasi
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="glass mt-4 overflow-hidden rounded-3xl">
        <table className="w-full text-left text-[12.5px]">
          <thead>
            <tr className="text-[11px] uppercase tracking-wider text-faint">
              <th className="border-b border-line px-4 py-2.5 font-semibold">Waktu</th>
              <th className="border-b border-line px-4 py-2.5 font-semibold">Tujuan</th>
              <th className="border-b border-line px-4 py-2.5 font-semibold">Jenis</th>
              <th className="border-b border-line px-4 py-2.5 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody>
            {logs.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-muted">
                  Belum ada email terkirim.
                </td>
              </tr>
            ) : (
              logs.map((l) => {
                const st = STATUS_EMAIL[l.status] ?? { label: l.status, tone: "text-muted" };
                return (
                  <tr key={l.id} className="align-top">
                    <td className="border-b border-line px-4 py-2.5 text-muted">{WAKTU.format(l.createdAt)}</td>
                    <td className="border-b border-line px-4 py-2.5">
                      <span className="block max-w-[220px] truncate text-soft" title={l.recipient}>{l.recipient}</span>
                      {l.error ? <span className="mt-0.5 block max-w-[320px] text-[11px] leading-snug text-danger">{l.error}</span> : null}
                    </td>
                    <td className="border-b border-line px-4 py-2.5 text-muted">{TEMPLATE_EMAIL[l.template] ?? l.template}</td>
                    <td className={`border-b border-line px-4 py-2.5 font-semibold ${st.tone}`}>{st.label}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11.5px] text-faint">
        50 email terakhir. Email gagal biasanya karena domain pengirim belum diverifikasi di Resend.
      </p>
    </div>
  );
}
