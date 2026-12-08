import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/AuthShell";
import { LoginForm } from "@/components/auth/LoginForm";
import { googleEnabled } from "@/lib/auth";

export const metadata: Metadata = { title: "Masuk", robots: { index: false, follow: true } };

export default function MasukPage() {
  return (
    <AuthShell
      title="Masuk"
      subtitle="Masuk untuk melanjutkan pembayaran, memantau pesanan, dan mengambil kredensial Anda."
    >
      <Suspense fallback={null}>
        <LoginForm googleEnabled={googleEnabled} />
      </Suspense>
    </AuthShell>
  );
}
