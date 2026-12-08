// Pengirim email (8 Des 2026): Resend untuk verifikasi email dan atur ulang
// kata sandi. Tanpa RESEND_API_KEY (dev tanpa kredensial), tautan dicetak ke
// konsol agar alur tetap bisa diuji. Kegagalan pengiriman tidak menggagalkan
// pendaftaran; pengguna bisa memakai "kirim ulang verifikasi".

import { prisma } from "./prisma";

const RESEND_API_KEY = process.env.RESEND_API_KEY ?? "";
const EMAIL_FROM = process.env.EMAIL_FROM ?? "SPNB DIGITAL <onboarding@resend.dev>";

const WRAP = (title: string, body: string, ctaLabel: string, url: string) => `
<!DOCTYPE html>
<html lang="id">
<body style="margin:0;padding:24px;background:#f4f7fa;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="background:#0b2a3a;padding:24px 28px;">
        <span style="color:#ffffff;font-size:15px;font-weight:bold;letter-spacing:2px;">SPNB DIGITAL</span>
        <span style="display:block;color:#9fc3d4;font-size:11px;margin-top:4px;">TOKO PREMIUM</span>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;">
        <h1 style="margin:0 0 12px;font-size:19px;color:#0b2a3a;">${title}</h1>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#42525c;">${body}</p>
        <a href="${url}" style="display:inline-block;background:#0ea5c4;color:#ffffff;text-decoration:none;font-size:14px;font-weight:bold;padding:12px 22px;border-radius:999px;">${ctaLabel}</a>
        <p style="margin:20px 0 0;font-size:12px;line-height:1.6;color:#7a8892;">
          Jika tombol tidak berfungsi, salin tautan ini ke peramban:<br>
          <span style="color:#0ea5c4;word-break:break-all;">${url}</span>
        </p>
        <p style="margin:20px 0 0;font-size:12px;color:#7a8892;">Tautan berlaku 1 jam. Abaikan email ini bila Anda tidak merasa meminta.</p>
      </td>
    </tr>
  </table>
</body>
</html>`;

type MailContent = { title: string; body: string; ctaLabel: string; url: string };

export async function sendMail(
  to: string,
  subject: string,
  content: MailContent,
  template = "email",
): Promise<{ ok: boolean; skipped?: boolean; error?: string }> {
  const html = WRAP(content.title, content.body, content.ctaLabel, content.url);
  if (!RESEND_API_KEY) {
    console.log(`[mail:dev] ke=${to} subjek="${subject}" tautan=${content.url}`);
    await catat(to, subject, template, "SKIPPED", undefined, "RESEND_API_KEY kosong");
    return { ok: true, skipped: true };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: EMAIL_FROM, to: [to], subject, html }),
    });
    const data = (await res.json().catch(() => null)) as { id?: string; message?: string } | null;
    if (!res.ok) {
      console.error(`[mail] gagal ke=${to} status=${res.status} pesan=${data?.message ?? "?"}`);
      await catat(to, subject, template, "FAILED", undefined, data?.message ?? `HTTP ${res.status}`);
      return { ok: false, error: data?.message ?? `HTTP ${res.status}` };
    }
    await catat(to, subject, template, "SENT", data?.id);
    return { ok: true };
  } catch (error) {
    console.error(`[mail] gagal ke=${to}:`, String(error));
    await catat(to, subject, template, "FAILED", undefined, String(error));
    return { ok: false, error: String(error) };
  }
}

/** Catat setiap percobaan kirim agar admin bisa mengeceknya di panel. */
async function catat(
  recipient: string,
  subject: string,
  template: string,
  status: "SENT" | "FAILED" | "SKIPPED",
  providerId?: string,
  error?: string,
) {
  try {
    await prisma.emailLog.create({ data: { recipient, subject, template, status, providerId, error } });
  } catch (e) {
    console.error("[mail] gagal menulis email_log:", String(e));
  }
}

export const verificationMail = (url: string) => ({
  title: "Verifikasi email Anda",
  body: "Satu langkah lagi: konfirmasi email ini agar Anda bisa membeli dan menerima akun di halaman pesanan.",
  ctaLabel: "Verifikasi email",
  url,
});

export const renderCodeEmail = (code: string, url: string) => `
<!DOCTYPE html>
<html lang="id">
<body style="margin:0;padding:24px;background:#f4f7fa;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="background:#0b2a3a;padding:24px 28px;">
        <span style="color:#ffffff;font-size:15px;font-weight:bold;letter-spacing:2px;">SPNB DIGITAL</span>
        <span style="display:block;color:#9fc3d4;font-size:11px;margin-top:4px;">TOKO PREMIUM</span>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;">
        <h1 style="margin:0 0 12px;font-size:19px;color:#0b2a3a;">Kode verifikasi Anda</h1>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#42525c;">Masukkan kode berikut di halaman verifikasi untuk mengaktifkan akun Anda. Kode berlaku 10 menit.</p>
        <div style="background:#eef7fb;border:1px solid #cfe6f0;border-radius:12px;padding:18px;text-align:center;">
          <span style="font-family:'Courier New',monospace;font-size:32px;font-weight:bold;letter-spacing:8px;color:#0b2a3a;">${code}</span>
        </div>
        <p style="margin:20px 0 0;font-size:12px;line-height:1.6;color:#7a8892;">
          Halaman verifikasi: <a href="${url}" style="color:#0ea5c4;">${url}</a>
        </p>
        <p style="margin:16px 0 0;font-size:12px;color:#7a8892;">Jangan bagikan kode ini ke siapa pun. Abaikan email ini bila Anda tidak merasa memintanya.</p>
      </td>
    </tr>
  </table>
</body>
</html>`;

/** Kirim email berisi kode 6 angka (D-90). */
export async function sendVerificationCodeMail(
  to: string,
  code: string,
  url: string,
): Promise<{ ok: boolean; error?: string }> {
  const subject = "Kode verifikasi SPNB DIGITAL";
  const html = renderCodeEmail(code, url);
  if (!RESEND_API_KEY) {
    console.log(`[mail:dev] ke=${to} subjek="${subject}" kode=${code}`);
    await catat(to, subject, "verification_code", "SKIPPED", undefined, "RESEND_API_KEY kosong");
    return { ok: true };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: EMAIL_FROM, to: [to], subject, html }),
    });
    const data = (await res.json().catch(() => null)) as { id?: string; message?: string } | null;
    if (!res.ok) {
      console.error(`[mail] gagal ke=${to} status=${res.status} pesan=${data?.message ?? "?"}`);
      await catat(to, subject, "verification_code", "FAILED", undefined, data?.message ?? `HTTP ${res.status}`);
      return { ok: false, error: data?.message ?? `HTTP ${res.status}` };
    }
    await catat(to, subject, "verification_code", "SENT", data?.id);
    return { ok: true };
  } catch (error) {
    await catat(to, subject, "verification_code", "FAILED", undefined, String(error));
    return { ok: false, error: String(error) };
  }
}

export const resetPasswordMail = (url: string) => ({
  title: "Atur ulang kata sandi",
  body: "Kami menerima permintaan atur ulang kata sandi untuk akun Anda. Tautan ini hanya berlaku 1 jam.",
  ctaLabel: "Atur ulang kata sandi",
  url,
});
