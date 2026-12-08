"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { refreshSession } from "@/components/SessionProvider";

/** Normalisasi nomor Indonesia ke E.164: 08xx/8xx -> +628xx. */
export function normalizePhoneE164(input: string): string | null {
  const digits = input.replace(/[\s()-]/g, "");
  let body = "";
  if (digits.startsWith("+62")) body = digits.slice(3);
  else if (digits.startsWith("62")) body = digits.slice(2);
  else if (digits.startsWith("0")) body = digits.slice(1);
  else if (digits.startsWith("8")) body = digits;
  else return null;
  body = body.replace(/\D/g, "");
  if (!/^8\d{7,12}$/.test(body)) return null;
  return `+62${body}`;
}

export function ProfileForm({
  email,
  initialName,
  initialPhone,
  initialOptIn,
  emailVerified,
}: {
  email: string;
  initialName: string;
  initialPhone: string;
  initialOptIn: boolean;
  emailVerified: boolean;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [optIn, setOptIn] = useState(initialOptIn);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const phoneE164 = phone.trim() ? normalizePhoneE164(phone) : "";
    if (phone.trim() && !phoneE164) {
      setError("Nomor WhatsApp tidak valid. Contoh: 0812 3456 7890.");
      return;
    }
    setBusy(true);
    setError("");
    setSaved(false);
    const { error } = await authClient.updateUser({
      name,
      phoneE164: phoneE164 || null,
      waOptIn: optIn,
    });
    if (error) {
      setError(error.message ?? "Gagal menyimpan. Coba lagi.");
      setBusy(false);
      return;
    }
    setSaved(true);
    setBusy(false);
    router.refresh();
  };

  return (
    <form onSubmit={submit} className="space-y-3.5">
      {!emailVerified ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warn/25 bg-[#2E2A16] px-3.5 py-2.5">
          <p className="text-[12.5px] text-warn">Email belum terverifikasi. Verifikasi diperlukan sebelum checkout.</p>
          <a href="/verifikasi-email" className="text-[12.5px] font-semibold text-warn underline underline-offset-2">
            Verifikasi
          </a>
        </div>
      ) : null}

      <label className="block">
        <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Email</span>
        <input suppressHydrationWarning value={email} disabled className="field opacity-60" />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Nama</span>
        <input suppressHydrationWarning required value={name} onChange={(e) => setName(e.target.value)} className="field" />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Nomor WhatsApp</span>
        <input suppressHydrationWarning
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="field"
          placeholder="0812 3456 7890"
        />
        <span className="mt-1.5 block text-[11.5px] text-faint">Disimpan sebagai +62. Dipakai untuk notifikasi pesanan.</span>
      </label>
      <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-line bg-surface p-3.5">
        <input suppressHydrationWarning
          type="checkbox"
          checked={optIn}
          onChange={(e) => setOptIn(e.target.checked)}
          className="mt-0.5 h-6 w-6 shrink-0 accent-[#00b6dd]"
        />
        <span className="text-[12.5px] leading-relaxed text-soft">
          Kirim notifikasi pesanan ke WhatsApp (status bayar, kredensial, garansi).
        </span>
      </label>

      {error ? <p className="rounded-xl border border-danger/30 bg-[#33201F] px-3.5 py-2.5 text-[12.5px] text-danger">{error}</p> : null}
      {saved ? <p className="rounded-xl border border-ok/25 bg-[#123328] px-3.5 py-2.5 text-[12.5px] text-ok">Profil tersimpan.</p> : null}

      <button suppressHydrationWarning type="submit" disabled={busy} className="btn-primary h-[50px] w-full text-sm disabled:opacity-50">
        {busy ? "Menyimpan…" : "Simpan perubahan"}
      </button>
    </form>
  );
}

export function SignOutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const signOut = async () => {
    if (busy) return;
    setBusy(true);
    await authClient.signOut();
    refreshSession();
    router.push("/");
    router.refresh();
  };

  return (
    <button suppressHydrationWarning type="button" onClick={signOut} disabled={busy} className="btn-ghost h-11 w-full text-sm disabled:opacity-50">
      {busy ? "Keluar…" : "Keluar dari akun"}
    </button>
  );
}
