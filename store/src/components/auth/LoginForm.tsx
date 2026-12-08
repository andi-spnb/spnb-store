"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { refreshSession } from "@/components/SessionProvider";
import { ConsentCheckbox } from "./ConsentCheckbox";
import { AuthDivider, GoogleButton, useOAuthError } from "./GoogleButton";

export function LoginForm({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const raw = params.get("next") ?? "/";
  // Anti open redirect: hanya path internal yang diizinkan.
  const next = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(useOAuthError());
  const [agreed, setAgreed] = useState(false);
  const [consentError, setConsentError] = useState("");
  const consentRef = useRef<HTMLInputElement | null>(null);

  const requireConsent = () => {
    if (agreed) return true;
    setConsentError("Centang Syarat & Ketentuan untuk melanjutkan.");
    consentRef.current?.focus();
    return false;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (!requireConsent()) return;
    setBusy(true);
    setError("");
    const { error } = await authClient.signIn.email({ email, password, callbackURL: next });
    if (error) {
      setError(
        error.code === "INVALID_EMAIL_OR_PASSWORD"
          ? "Email atau kata sandi salah."
          : error.message ?? "Gagal masuk. Coba lagi.",
      );
      setBusy(false);
      return;
    }
    refreshSession();
    router.push(next);
    router.refresh();
  };

  return (
    <form onSubmit={submit} className="space-y-3.5">
      {googleEnabled ? (
        <>
          <GoogleButton next={next} returnTo="/masuk" guard={requireConsent} />
          <AuthDivider />
        </>
      ) : null}

      <label className="block">
        <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Email</span>
        <input
          suppressHydrationWarning
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="field"
          placeholder="nama@email.com"
        />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Kata sandi</span>
        <input
          suppressHydrationWarning
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="field"
          placeholder="Kata sandi kamu"
        />
      </label>

      <ConsentCheckbox
        id="login-setuju"
        checked={agreed}
        onChange={(next) => {
          setAgreed(next);
          if (next) setConsentError("");
        }}
        error={consentError}
        inputRef={consentRef}
      />

      {error ? <p role="alert" className="rounded-xl border border-danger/30 bg-tone-danger-bg px-3.5 py-2.5 text-[12.5px] text-danger">{error}</p> : null}

      <button type="submit" suppressHydrationWarning disabled={busy} className="btn-primary h-[50px] w-full text-sm disabled:opacity-50">
        {busy ? "Memproses…" : "Masuk"}
      </button>

      <div className="flex flex-wrap items-center justify-between gap-x-3 text-[12.5px]">
        <Link href="/lupa-password" className="inline-flex min-h-[34px] items-center text-muted hover:text-fg">
          Lupa kata sandi?
        </Link>
        <Link href={`/daftar${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`} className="inline-flex min-h-[34px] items-center font-semibold text-haze hover:text-fg">
          Daftar
        </Link>
      </div>
    </form>
  );
}
