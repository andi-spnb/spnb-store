"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { refreshSession, useSession } from "@/components/SessionProvider";

type Channel = "EMAIL" | "WHATSAPP";

// Verifikasi email (D-90): dua kanal (email dan WhatsApp), masing-masing
// mengirim kode 6 angka. Tautan dari email lama tetap didukung lewat token.
export function VerifyEmailPanel() {
  const params = useSearchParams();
  const token = params.get("token");
  const emailParam = params.get("email") ?? "";
  const { user, resolved } = useSession();

  const [status, setStatus] = useState<"idle" | "verifying" | "ok" | "error">(token ? "verifying" : "idle");
  const [error, setError] = useState("");

  const [sentTo, setSentTo] = useState<{ channel: Channel; target: string } | null>(null);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<Channel | "confirm" | null>(null);
  const [notice, setNotice] = useState("");
  const [codeError, setCodeError] = useState("");
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (!token) return;
    authClient
      .verifyEmail({ query: { token, callbackURL: "/akun" } })
      .then(({ error }) => {
        if (error) {
          setError(error.message ?? "Tautan tidak valid atau kedaluwarsa.");
          setStatus("error");
        } else {
          setStatus("ok");
          refreshSession();
        }
      })
      .catch(() => {
        setError("Tautan tidak valid atau kedaluwarsa.");
        setStatus("error");
      });
  }, [token]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((v) => v - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const kirim = async (channel: Channel) => {
    setBusy(channel);
    setNotice("");
    setCodeError("");
    try {
      const res = await fetch("/api/verify/send", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ channel }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string; target?: string; devCode?: string } | null;
      if (!res.ok) {
        setCodeError(data?.error ?? "Gagal mengirim kode.");
      } else {
        setSentTo({ channel, target: data?.target ?? "" });
        setDevCode(data?.devCode ?? null);
        setCode("");
        setCooldown(60);
        setNotice(
          channel === "EMAIL"
            ? `Kode dikirim ke ${data?.target ?? "email kamu"}. Periksa kotak masuk dan folder spam.`
            : `Kode dikirim lewat WhatsApp ke ${data?.target ?? "nomor kamu"}.`,
        );
      }
    } catch {
      setCodeError("Gagal mengirim kode. Coba lagi.");
    } finally {
      setBusy(null);
    }
  };

  const konfirmasi = async () => {
    setBusy("confirm");
    setCodeError("");
    try {
      const res = await fetch("/api/verify/confirm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setCodeError(data?.error ?? "Kode tidak valid.");
      } else {
        setStatus("ok");
        refreshSession();
      }
    } catch {
      setCodeError("Gagal memverifikasi kode. Coba lagi.");
    } finally {
      setBusy(null);
    }
  };

  if (status === "ok") {
    return (
      <div className="space-y-4">
        <p className="rounded-xl border border-ok/25 bg-[#123328] px-3.5 py-3 text-[13px] leading-relaxed text-ok">
          Email terverifikasi. Akun kamu siap dipakai berbelanja.
        </p>
        <Link href="/katalog" className="btn-primary h-11 w-full text-sm">
          Mulai belanja
        </Link>
      </div>
    );
  }

  if (status === "verifying") {
    return <p className="text-[13.5px] text-soft">Memverifikasi tautan…</p>;
  }

  if (resolved && !user) {
    return (
      <div className="space-y-4">
        <p className="text-[13.5px] leading-relaxed text-soft">
          Masuk dulu untuk memverifikasi email{emailParam ? ` ${emailParam}` : ""}. Kode dikirim ke email dan WhatsApp akun kamu.
        </p>
        <Link href="/masuk?next=/verifikasi-email" className="btn-primary h-11 w-full text-sm">
          Masuk
        </Link>
      </div>
    );
  }

  if (!resolved) {
    return <p className="text-[13.5px] text-soft">Memeriksa sesi…</p>;
  }

  return (
    <div className="space-y-4">
      <p className="text-[13.5px] leading-relaxed text-soft">
        Pilih kanal untuk menerima kode verifikasi 6 angka. Kode berlaku 10 menit.
      </p>

      {status === "error" ? (
        <p className="rounded-xl border border-danger/30 bg-[#33201F] px-3.5 py-2.5 text-[12.5px] text-danger">{error}</p>
      ) : null}

      <div className="grid gap-2.5 sm:grid-cols-2">
        <button
          suppressHydrationWarning
          type="button"
          onClick={() => kirim("EMAIL")}
          disabled={busy !== null || cooldown > 0}
          className="btn-primary h-[50px] text-sm disabled:opacity-50"
        >
          {busy === "EMAIL" ? "Mengirim…" : "Kirim kode via Email"}
        </button>
        <button
          suppressHydrationWarning
          type="button"
          onClick={() => kirim("WHATSAPP")}
          disabled={busy !== null || cooldown > 0}
          className="btn-ghost h-[50px] text-sm disabled:opacity-50"
        >
          {busy === "WHATSAPP" ? "Mengirim…" : "Kirim kode via WhatsApp"}
        </button>
      </div>

      {notice ? (
        <p className="rounded-xl border border-ok/25 bg-[#123328] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-ok">
          {notice}
        </p>
      ) : null}
      {devCode ? (
        <p className="rounded-xl border border-line px-3.5 py-2.5 text-[12px] text-muted">
          Mode pengembangan, kode juga dicetak di log server: <span className="font-mono font-bold text-fg">{devCode}</span>
        </p>
      ) : null}

      {sentTo ? (
        <div className="space-y-3">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Kode verifikasi</span>
            <input
              suppressHydrationWarning
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              placeholder="6 angka"
              className="field h-[50px] text-center font-mono text-[19px] tracking-[0.4em]"
            />
          </label>
          <button
            suppressHydrationWarning
            type="button"
            onClick={konfirmasi}
            disabled={busy !== null || code.length !== 6}
            className="btn-primary h-11 w-full text-sm disabled:opacity-50"
          >
            {busy === "confirm" ? "Memeriksa…" : "Verifikasi"}
          </button>
          <p className="text-[11.5px] text-faint">
            {cooldown > 0
              ? `Bisa minta kode lagi dalam ${cooldown} detik.`
              : "Belum menerima kode? Minta ulang lewat tombol di atas."}
          </p>
        </div>
      ) : null}

      {codeError ? (
        <p role="alert" className="rounded-xl border border-danger/30 bg-[#33201F] px-3.5 py-2.5 text-[12.5px]">
          <span className="text-danger">{codeError}</span>
        </p>
      ) : null}

      <p className="text-[12px] leading-relaxed text-faint">
        Tautan verifikasi lama dari email juga masih berlaku. Nomor WhatsApp diambil dari halaman Profil.
      </p>
    </div>
  );
}
