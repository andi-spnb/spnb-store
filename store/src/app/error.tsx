"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-[560px] flex-col items-center justify-center px-5 text-center">
      <p className="eyebrow">Ups</p>
      <h1 className="mt-3 text-[34px] font-bold tracking-tight">Terjadi kesalahan.</h1>
      <p className="mt-3 text-sm leading-relaxed text-white/65">
        Coba lagi. Bila masih terjadi, hubungi kami lewat WhatsApp.
      </p>
      <button suppressHydrationWarning type="button" onClick={reset} className="btn-primary mt-7 h-12 w-full max-w-[280px] text-sm">
        Coba lagi
      </button>
    </div>
  );
}
