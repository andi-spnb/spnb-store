"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function ResendVerification({ initialEmail = "" }: { initialEmail?: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const send = async () => {
    if (!email || busy) return;
    setBusy(true);
    setError("");
    const { error } = await authClient.sendVerificationEmail({ email, callbackURL: "/akun" });
    if (error) {
      setError(error.message ?? "Gagal mengirim. Coba lagi.");
      setBusy(false);
      return;
    }
    setSent(true);
    setBusy(false);
  };

  return (
    <div className="space-y-3.5">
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
      {sent ? (
        <p className="rounded-xl border border-ok/25 bg-[#123328] px-3.5 py-2.5 text-[12.5px] text-ok">
          Tautan verifikasi dikirim. Periksa kotak masuk kamu.
        </p>
      ) : null}
      {error ? <p className="rounded-xl border border-danger/30 bg-[#33201F] px-3.5 py-2.5 text-[12.5px] text-danger">{error}</p> : null}
      <button suppressHydrationWarning type="button" onClick={send} disabled={busy || !email} className="btn-primary h-[50px] w-full text-sm disabled:opacity-50">
        {busy ? "Mengirim…" : "Kirim ulang tautan verifikasi"}
      </button>
    </div>
  );
}
