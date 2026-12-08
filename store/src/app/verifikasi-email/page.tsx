import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { VerifyEmailPanel } from "@/components/auth/VerifyEmailPanel";

export const metadata: Metadata = { title: "Verifikasi email", robots: { index: false, follow: false } };

export default function VerifikasiEmailPage() {
  return (
    <AuthShell title="Verifikasi email" subtitle="Langkah terakhir sebelum bisa berbelanja.">
      <Suspense fallback={null}>
        <VerifyEmailPanel />
      </Suspense>
    </AuthShell>
  );
}
