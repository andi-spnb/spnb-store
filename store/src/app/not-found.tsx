import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-[560px] flex-col items-center justify-center px-5 text-center">
      <p className="eyebrow">404</p>
      <h1 className="mt-3 text-[34px] font-bold tracking-tight">Halaman tidak ditemukan.</h1>
      <p className="mt-3 text-sm leading-relaxed text-white/65">
        Tautan yang kamu buka tidak ada atau sudah dipindahkan.
      </p>
      <Link href="/" className="btn-primary mt-7 h-12 w-full max-w-[280px] text-sm">
        Kembali ke beranda
      </Link>
    </div>
  );
}
