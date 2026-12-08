import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { ForgotPasswordForm } from "@/components/auth/PasswordForms";

export const metadata: Metadata = { title: "Lupa kata sandi", robots: { index: false, follow: false } };

export default function LupaPasswordPage() {
  return (
    <AuthShell
      title="Lupa kata sandi"
      subtitle="Masukkan email kamu; tautan atur ulang akan dikirim bila email terdaftar."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
