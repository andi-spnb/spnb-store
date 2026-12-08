"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    if (error) {
      setError(error.message ?? "Gagal mengirim. Coba lagi.");
      setBusy(false);
      return;
    }
    setSent(true);
    setBusy(false);
  };

  if (sent) {
    return (
      <div className="space-y-4">
        <p className="rounded-xl border border-ok/25 bg-[#123328] px-3.5 py-3 text-[13px] leading-relaxed text-ok">
          Jika email terdaftar, tautan atur ulang kata sandi sudah dikirim ke <strong>{email}</strong>.
        </p>
        <Link href="/masuk" className="btn-ghost h-11 w-full text-sm">
          Kembali ke masuk
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3.5">
      <label className="block">
        <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Email</span>
        <input suppressHydrationWarning
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="field"
          placeholder="nama@email.com"
        />
      </label>
      {error ? <p className="rounded-xl border border-danger/30 bg-[#33201F] px-3.5 py-2.5 text-[12.5px] text-danger">{error}</p> : null}
      <button suppressHydrationWarning type="submit" disabled={busy} className="btn-primary h-[50px] w-full text-sm disabled:opacity-50">
        {busy ? "Mengirim…" : "Kirim tautan atur ulang"}
      </button>
    </form>
  );
}

export function ResetPasswordForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (password.length < 8) {
      setError("Kata sandi minimal 8 karakter.");
      return;
    }
    setBusy(true);
    setError("");
    const { error } = await authClient.resetPassword({ newPassword: password, token });
    if (error) {
      setError(error.message ?? "Tautan tidak valid atau kedaluwarsa.");
      setBusy(false);
      return;
    }
    router.push("/masuk?reset=ok");
  };

  if (!token) {
    return (
      <div className="space-y-4">
        <p className="text-[13.5px] leading-relaxed text-soft">
          Tautan atur ulang tidak valid. Minta tautan baru lewat halaman lupa kata sandi.
        </p>
        <Link href="/lupa-password" className="btn-primary h-11 w-full text-sm">
          Minta tautan baru
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3.5">
      <label className="block">
        <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Kata sandi baru</span>
        <input suppressHydrationWarning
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
      {error ? <p className="rounded-xl border border-danger/30 bg-[#33201F] px-3.5 py-2.5 text-[12.5px] text-danger">{error}</p> : null}
      <button suppressHydrationWarning type="submit" disabled={busy} className="btn-primary h-[50px] w-full text-sm disabled:opacity-50">
        {busy ? "Menyimpan…" : "Simpan kata sandi baru"}
      </button>
    </form>
  );
}
