import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/AuthShell";
import { ProfileForm, SignOutButton } from "@/components/auth/ProfileForm";
import { auth } from "@/lib/auth";

export const metadata: Metadata = { title: "Akun", robots: { index: false, follow: false } };

export default async function AkunPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/masuk?next=/akun");

  const { user } = session;
  const phone = (user as { phoneE164?: string | null }).phoneE164 ?? "";
  const optIn = Boolean((user as { waOptIn?: boolean | null }).waOptIn);

  return (
    <AuthShell title="Akun" subtitle="Data profil dan preferensi notifikasi pesanan kamu.">
      <ProfileForm
        email={user.email}
        initialName={user.name}
        initialPhone={phone}
        initialOptIn={optIn}
        emailVerified={user.emailVerified}
      />
      <div className="mt-4">
        <SignOutButton />
      </div>
    </AuthShell>
  );
}
