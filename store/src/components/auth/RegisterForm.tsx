"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { refreshSession } from "@/components/SessionProvider";
import { ConsentCheckbox } from "./ConsentCheckbox";
import { AuthDivider, GoogleButton, useOAuthError } from "./GoogleButton";

export function RegisterForm({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const raw = params.get("next") ?? "/";
  // Anti open redirect: hanya path internal yang diizinkan.
  const next = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";

  const [name, setName] = useState("");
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
    if (password.length < 8) {
      setError("Kata sandi minimal 8 karakter.");
      return;
    }
    if (!agreed) {
      setConsentError("Centang Syarat & Ketentuan untuk melanjutkan.");
      consentRef.current?.focus();
      return;
    }
    setBusy(true);
    setError("");
    const { error } = await authClient.signUp.email({ name, email, password, callbackURL: next });
    if (error) {
      setError(
        error.code === "USER_ALREADY_EXISTS"
          ? "Email sudah terdaftar. Coba masuk."
          : error.message ?? "Gagal mendaftar. Coba lagi.",
      );
      setBusy(false);
      return;
    }
    // Pendaftaran tidak otomatis mengirim email; kirim eksplisit di sini.
    await authClient.sendVerificationEmail({ email, callbackURL: "/akun" });
    refreshSession();
    router.push(`/verifikasi-email?email=${encodeURIComponent(email)}`);
  };

  return (
    <form onSubmit={submit} className="space-y-3.5">
      {googleEnabled ? (
        <>
          <GoogleButton next={next} returnTo="/daftar" guard={requireConsent} label="Daftar dengan Google" />
          <AuthDivider />
        </>
      ) : null}

      <label className="block">
        <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Nama</span>
        <input
          suppressHydrationWarning
          required
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="field"
          placeholder="Nama kamu"
        />
      </label>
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
          minLength={8}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="field"
          placeholder="Minimal 8 karakter"
        />
      </label>

      <ConsentCheckbox
        id="daftar-setuju"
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
        {busy ? "Memproses…" : "Buat akun"}
      </button>

      <p className="flex flex-wrap items-center justify-center gap-x-1 text-[12.5px] text-muted">
        Sudah punya akun?
        <Link href={`/masuk${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`} className="inline-flex min-h-[34px] items-center font-semibold text-haze hover:text-fg">
          Masuk
        </Link>
      </p>
    </form>
  );
}
