"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

/** Pesan ramah untuk kode kesalahan OAuth yang dikembalikan ke halaman. */
const OAUTH_ERROR: Record<string, string> = {
  access_denied: "Akses ke akun Google dibatalkan. Anda bisa mencoba lagi kapan saja.",
  account_not_linked:
    "Email ini sudah terdaftar dengan kata sandi. Masuk dengan kata sandi, lalu ulangi dengan Google.",
  signup_disabled: "Pendaftaran dengan Google sedang dinonaktifkan. Gunakan email dan kata sandi.",
  state_mismatch: "Sesi Google kedaluwarsa. Silakan ulangi proses masuk.",
  please_restart_the_process: "Sesi Google kedaluwarsa. Silakan ulangi proses masuk.",
  oauth_provider_not_found: "Masuk dengan Google belum tersedia. Gunakan email dan kata sandi.",
};

export function oauthErrorMessage(code: string | null | undefined): string {
  if (!code) return "";
  return OAUTH_ERROR[code] ?? "Masuk dengan Google gagal. Coba lagi atau gunakan email dan kata sandi.";
}

/** Baca ?error= yang dipasang Better Auth setelah pengalihan dari Google. */
export function useOAuthError(): string {
  const params = useSearchParams();
  return oauthErrorMessage(params.get("error"));
}

/**
 * Tombol "Lanjut dengan Google". Menahan diri bila `guard` menolak (mis. centang
 * Syarat & Ketentuan belum dicentang) sehingga aturan persetujuan tetap sama
 * dengan form email.
 */
export function GoogleButton({
  next,
  returnTo,
  guard,
  label = "Lanjut dengan Google",
}: {
  next: string;
  returnTo: string;
  guard?: () => boolean;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const start = async () => {
    if (busy) return;
    if (guard && !guard()) return;
    setBusy(true);
    setError("");
    const callbackURL = next;
    const errorCallbackURL = `${returnTo}?error=oauth_failed`;
    const { data, error } = await authClient.signIn.social({ provider: "google", callbackURL, errorCallbackURL });
    // Kesalahan sebelum pengalihan (mis. provider belum dikonfigurasi).
    if (error) {
      setError(error.message ? oauthErrorMessage(error.code ?? "") || error.message : "Masuk dengan Google gagal. Coba lagi.");
      setBusy(false);
      return;
    }
    // Sebagian versi klien tidak mengalihkan sendiri; pakai URL yang dikembalikan.
    const url = (data as { url?: string } | undefined)?.url;
    if (url) window.location.assign(url);
  };

  return (
    <div className="space-y-2">
      <button
        type="button"
        suppressHydrationWarning
        onClick={() => void start()}
        disabled={busy}
        className="btn-ghost h-[50px] w-full text-sm disabled:opacity-60"
      >
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden="true">
          <path
            fill="#EA4335"
            d="M12 10.2v3.9h5.5c-.25 1.3-1.6 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.2 14.7 2.2 12 2.2c-5.4 0-9.8 4.4-9.8 9.8s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.7-.1-1.2-.2-1.8H12z"
          />
        </svg>
        {busy ? "Membuka Google…" : label}
      </button>
      {error ? (
        <p role="alert" className="text-[12px] font-semibold text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Garis pemisah "ATAU" antara tombol Google dan form email. */
export function AuthDivider() {
  return (
    <div className="flex items-center gap-3 py-1 text-[11px] font-semibold tracking-widest text-faint">
      <span className="h-px flex-1 bg-surface-2" /> ATAU <span className="h-px flex-1 bg-surface-2" />
    </div>
  );
}
