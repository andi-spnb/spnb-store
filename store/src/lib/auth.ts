import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { resetPasswordMail, sendMail, verificationMail } from "./mail";
import { prisma } from "./prisma";

export const appBaseUrl = process.env.APP_BASE_URL ?? "http://localhost:3010";
const googleId = process.env.GOOGLE_CLIENT_ID;
const googleSecret = process.env.GOOGLE_CLIENT_SECRET;
export const googleEnabled = Boolean(googleId && googleSecret);

// Email dikirim lewat Resend (RESEND_API_KEY); tanpa kredensial, tautan
// dicetak ke konsol (dev). Kegagalan dikirim tidak menggagalkan alur auth.
async function kirimMail(to: string, subject: string, url: string, template: string, mail: (url: string) => { title: string; body: string; ctaLabel: string; url: string }) {
  const hasil = await sendMail(to, subject, mail(url), template);
  if (!hasil.ok) console.error(`[mail] email ${subject} gagal dikirim ke ${to}: ${hasil.error}`);
}

export const auth = betterAuth({
  baseURL: appBaseUrl,
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    // Login tetap boleh sebelum verifikasi; kewajiban verifikasi dicek saat
    // checkout (FR-AUTH-02: wajib verifikasi sebelum membeli).
    requireEmailVerification: false,
    resetPasswordTokenExpiresIn: 3600,
    sendResetPassword: async ({ user, token }) => {
      await kirimMail(user.email, "Atur ulang kata sandi SPNB DIGITAL", `${appBaseUrl}/reset-password?token=${token}`, "reset_password", resetPasswordMail);
    },
  },
  emailVerification: {
    sendVerificationEmail: async ({ user, token }) => {
      await kirimMail(user.email, "Verifikasi email SPNB DIGITAL", `${appBaseUrl}/verifikasi-email?token=${token}`, "verification", verificationMail);
    },
    autoSignInAfterVerification: true,
  },
  ...(googleEnabled
    ? {
        socialProviders: {
          google: {
            clientId: googleId!,
            clientSecret: googleSecret!,
            // Email Google sudah diverifikasi Google; minta akun memilih agar
            // pengguna yang punya beberapa akun tidak masuk ke akun yang salah.
            prompt: "select_account",
          },
        },
        // Pengguna yang mendaftar dengan email + kata sandi boleh masuk dengan
        // Google pada email yang sama (Google memverifikasi kepemilikan email).
        accountLinking: {
          enabled: true,
          trustedProviders: ["google"],
          allowDifferentEmails: false,
        },
      }
    : {}),
  user: {
    additionalFields: {
      phoneE164: { type: "string", required: false },
      waOptIn: { type: "boolean", required: false, defaultValue: false },
      role: { type: "string", required: false, defaultValue: "CUSTOMER", input: false },
      status: { type: "string", required: false, defaultValue: "ACTIVE", input: false },
      twoFactorEnabled: { type: "boolean", required: false, defaultValue: false, input: false },
    },
  },
  // Batas laju per endpoint (bug 7 Des 2026: pengguna yang sudah masuk tetap
  // diminta login). `get-session` dipanggil tiap muat halaman dan oleh setiap
  // komponen yang membaca sesi; dengan batas global 200/15 menit, bucket per IP
  // habis dan endpoint membalas 429, sehingga aplikasi mengira pengguna tamu.
  // Endpoint baca sesi kini nyaris tanpa batas, sementara endpoint yang bisa
  // disalahgunakan tetap ketat.
  rateLimit: {
    enabled: true,
    window: 900,
    max: 900,
    customRules: {
      "/get-session": { window: 60, max: 600 },
      "/sign-in/email": { window: 900, max: 5 },
      "/sign-up/email": { window: 3600, max: 5 },
      "/forget-password": { window: 900, max: 3 },
      "/reset-password": { window: 900, max: 5 },
      "/send-verification-email": { window: 900, max: 5 },
    },
  },
  trustedOrigins: [appBaseUrl, "http://localhost:3010"],
});

/** Pengguna sesi saat ini (null bila tamu). */
export async function getSessionUser(headers: Headers) {
  const session = await auth.api.getSession({ headers });
  return session?.user ?? null;
}

/** Pengguna sesi dari request route handler. */
export async function getSessionUserFromRequest(request: Request) {
  return getSessionUser(request.headers);
}
