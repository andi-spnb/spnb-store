import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { googleEnabled } from "@/lib/auth";

export const metadata: Metadata = { title: "Daftar", robots: { index: false, follow: true } };

export default function DaftarPage() {
  return (
    <AuthShell
      title="Buat akun"
      subtitle="Satu akun untuk berbelanja, menyimpan riwayat pesanan, dan mengajukan klaim garansi."
    >
      <Suspense fallback={null}>
        <RegisterForm googleEnabled={googleEnabled} />
      </Suspense>
    </AuthShell>
  );
}
