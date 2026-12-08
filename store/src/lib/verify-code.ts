import { createHash, randomInt } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { sendVerificationCodeMail } from "@/lib/mail";
import { createWhatsAppAdapter } from "@/modules/notifications";

// Kode verifikasi email (D-90): 6 angka, berlaku 10 menit, maksimal 5
// percobaan, dikirim lewat email (Resend) atau WhatsApp (gateway sendiri).
// Yang disimpan hanya hash; kode mentah tidak pernah masuk database.

export const CODE_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const COOLDOWN_MS = 60 * 1000;
const MAX_PER_WINDOW = 5;
const WINDOW_MS = 15 * 60 * 1000;

export type Channel = "EMAIL" | "WHATSAPP";

const hash = (code: string, userId: string) => createHash("sha256").update(`${code}:${userId}`).digest("hex");

export function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  if (!domain) return email;
  const keep = name.slice(0, 2);
  return `${keep}${"*".repeat(Math.max(2, name.length - keep.length))}@${domain}`;
}

export function maskPhone(phone: string): string {
  return phone.length > 4 ? `${phone.slice(0, 5)}${"*".repeat(phone.length - 8)}${phone.slice(-3)}` : phone;
}

export type RequestResult = { ok: true; target: string; code?: string } | { ok: false; error: string };

/**
 * Buat dan kirim kode baru. `code` hanya diisi di luar produksi agar bisa diuji
 * tanpa membuka kotak masuk; di produksi tidak pernah keluar dari server.
 */
export async function requestVerificationCode(userId: string, channel: Channel): Promise<RequestResult> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, phoneE164: true, emailVerified: true },
  });
  if (!user) return { ok: false, error: "Akun tidak ditemukan." };
  if (user.emailVerified) return { ok: false, error: "Email kamu sudah terverifikasi." };

  if (channel === "WHATSAPP") {
    if (!user.phoneE164) return { ok: false, error: "Lengkapi nomor WhatsApp di halaman Profil dulu." };
  }

  const recent = await prisma.verificationCode.findMany({
    where: { userId, createdAt: { gt: new Date(Date.now() - WINDOW_MS) } },
    orderBy: { createdAt: "desc" },
    select: { createdAt: true },
  });
  if (recent.length >= MAX_PER_WINDOW) {
    return { ok: false, error: "Terlalu banyak permintaan. Coba lagi 15 menit lagi." };
  }
  if (recent[0] && Date.now() - recent[0].createdAt.getTime() < COOLDOWN_MS) {
    return { ok: false, error: "Tunggu 1 menit sebelum meminta kode lagi." };
  }

  const code = String(randomInt(100_000, 1_000_000));
  await prisma.$transaction([
    prisma.verificationCode.deleteMany({ where: { userId, consumedAt: null } }),
    prisma.verificationCode.create({
      data: {
        userId,
        channel,
        codeHash: hash(code, userId),
        expiresAt: new Date(Date.now() + CODE_TTL_MS),
      },
    }),
  ]);

  if (channel === "EMAIL") {
    const base = process.env.APP_BASE_URL ?? "http://localhost:3010";
    const result = await sendVerificationCodeMail(user.email, code, `${base}/verifikasi-email`);
    if (!result.ok) return { ok: false, error: "Email gagal dikirim. Coba WhatsApp atau ulangi sebentar lagi." };
    return { ok: true, target: maskEmail(user.email), code: process.env.NODE_ENV === "production" ? undefined : code };
  }

  const adapter = createWhatsAppAdapter();
  const sent = await adapter.send(
    user.phoneE164!,
    `SPNB STORE: kode verifikasi email kamu ${code}. Berlaku 10 menit. Jangan bagikan kode ini ke siapa pun.`,
  );
  if (!sent.ok) return { ok: false, error: "WhatsApp gagal mengirim. Pastikan gateway terhubung, atau pakai email." };
  return { ok: true, target: maskPhone(user.phoneE164!), code: process.env.NODE_ENV === "production" ? undefined : code };
}

export type ConfirmResult = { ok: true } | { ok: false; error: string };

/** Periksa kode dari kanal mana pun; sukses menandai email terverifikasi. */
export async function confirmVerificationCode(userId: string, rawCode: string): Promise<ConfirmResult> {
  const code = rawCode.replace(/\D/g, "");
  if (code.length !== 6) return { ok: false, error: "Kode terdiri dari 6 angka." };

  const row = await prisma.verificationCode.findFirst({
    where: { userId, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!row) return { ok: false, error: "Belum ada kode. Minta kode lewat email atau WhatsApp dulu." };
  if (row.expiresAt.getTime() < Date.now()) return { ok: false, error: "Kode kedaluwarsa. Minta kode baru." };
  if (row.attempts >= MAX_ATTEMPTS) return { ok: false, error: "Terlalu banyak percobaan. Minta kode baru." };

  if (row.codeHash !== hash(code, userId)) {
    await prisma.verificationCode.update({ where: { id: row.id }, data: { attempts: { increment: 1 } } });
    const left = MAX_ATTEMPTS - (row.attempts + 1);
    return { ok: false, error: left > 0 ? `Kode salah. Sisa ${left} percobaan.` : "Kode salah. Minta kode baru." };
  }

  await prisma.$transaction([
    prisma.verificationCode.update({ where: { id: row.id }, data: { consumedAt: new Date() } }),
    prisma.user.update({ where: { id: userId }, data: { emailVerified: true } }),
    prisma.auditLog.create({
      data: {
        actorId: userId,
        action: "EMAIL_VERIFIED_CODE",
        entityType: "user",
        entityId: userId,
        after: { channel: row.channel },
      },
    }),
  ]);
  return { ok: true };
}
