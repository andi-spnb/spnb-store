"use client";

import Link from "next/link";
import { useState } from "react";

export type BannerValues = {
  title: string;
  subtitle: string;
  badge: string;
  imageUrl: string;
  ctaLabel: string;
  ctaHref: string;
  sort: string;
  startsAt: string;
  endsAt: string;
};

export const EMPTY_BANNER: BannerValues = {
  title: "",
  subtitle: "",
  badge: "",
  imageUrl: "",
  ctaLabel: "",
  ctaHref: "",
  sort: "0",
  startsAt: "",
  endsAt: "",
};

const ERROR_TEXT: Record<string, string> = {
  judul: "Judul wajib 8 sampai 90 karakter.",
  subjudul: "Subjudul maksimal 300 karakter.",
  label: "Label kecil maksimal 24 karakter.",
  tombol: "Tombol butuh label dan tautan sekaligus (maksimal 32 karakter).",
  gambar: "URL gambar harus diawali / atau https://",
  tautan: "Tautan harus diawali / atau https://",
  jadwal: "Waktu selesai harus setelah waktu mulai.",
};

/** Form banner dengan pratinjau langsung di sampingnya. */
export function BannerForm({
  action,
  initial,
  bannerId,
  submitLabel,
  error,
  saved,
}: {
  action: (formData: FormData) => void | Promise<void>;
  initial: BannerValues;
  bannerId?: string;
  submitLabel: string;
  error?: string;
  saved?: boolean;
}) {
  const [v, setV] = useState<BannerValues>(initial);
  const set = (key: keyof BannerValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setV((prev) => ({ ...prev, [key]: e.target.value }));

  const hasCta = v.ctaLabel.trim() !== "" && v.ctaHref.trim() !== "";
  const errorText = error ? ERROR_TEXT[error] ?? "Data banner tidak valid." : "";

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
      <form action={action} className="glass space-y-4 rounded-3xl p-5 md:p-6">
        {bannerId ? <input suppressHydrationWarning type="hidden" name="bannerId" value={bannerId} /> : null}

        {errorText ? (
          <p role="alert" className="rounded-xl border border-danger/30 bg-tone-danger-bg px-3.5 py-2.5 text-[12.5px] text-danger">
            {errorText}
          </p>
        ) : null}
        {saved ? (
          <p role="status" className="rounded-xl border border-line bg-tone-ok-bg px-3.5 py-2.5 text-[12.5px] text-ok">
            Banner tersimpan.
          </p>
        ) : null}

        <label className="block">
          <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Judul</span>
          <input suppressHydrationWarning
            name="title"
            value={v.title}
            onChange={set("title")}
            maxLength={90}
            required
            className="field"
            placeholder="Produk digital premium dengan harga terjangkau."
          />
          <span className="mt-1 block text-[11px] text-faint">{v.title.length}/90 karakter</span>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Subjudul</span>
          <textarea suppressHydrationWarning
            name="subtitle"
            value={v.subtitle}
            onChange={set("subtitle")}
            rows={3}
            maxLength={300}
            className="field h-auto py-2.5"
            placeholder="Satu atau dua kalimat pendukung judul."
          />
          <span className="mt-1 block text-[11px] text-faint">{v.subtitle.length}/300 karakter</span>
        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Label kecil</span>
            <input suppressHydrationWarning name="badge" value={v.badge} onChange={set("badge")} maxLength={24} className="field" placeholder="Promo" />
            <span className="mt-1 block text-[11px] text-faint">Opsional, tampil di atas judul.</span>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Urutan</span>
            <input suppressHydrationWarning name="sort" value={v.sort} onChange={set("sort")} type="number" className="field" />
            <span className="mt-1 block text-[11px] text-faint">Angka kecil tampil lebih dahulu.</span>
          </label>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Gambar latar</span>
          <input suppressHydrationWarning
            name="imageUrl"
            value={v.imageUrl}
            onChange={set("imageUrl")}
            className="field font-mono text-[12.5px]"
            placeholder="/assets/banner-promo.jpg atau https://…"
            list="banner-aset"
          />
          <datalist id="banner-aset">
            <option value="/assets/sky-wide.webp" />
            <option value="/assets/sky-phone.webp" />
          </datalist>
          <span className="mt-1 block text-[11px] text-faint">
            Kosongkan untuk latar gradasi otomatis. Unggah berkas belum tersedia; letakkan gambar di
            <code className="mx-1 rounded bg-surface-2 px-1">store/public/assets</code> lalu tulis <code>/assets/nama.png</code>.
          </span>
        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Label tombol</span>
            <input suppressHydrationWarning name="ctaLabel" value={v.ctaLabel} onChange={set("ctaLabel")} maxLength={32} className="field" placeholder="Lihat katalog" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Tautan tombol</span>
            <input suppressHydrationWarning name="ctaHref" value={v.ctaHref} onChange={set("ctaHref")} className="field font-mono text-[12.5px]" placeholder="/katalog" />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Mulai tayang</span>
            <input suppressHydrationWarning name="startsAt" value={v.startsAt} onChange={set("startsAt")} type="datetime-local" className="field text-[12.5px]" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Selesai tayang</span>
            <input suppressHydrationWarning name="endsAt" value={v.endsAt} onChange={set("endsAt")} type="datetime-local" className="field text-[12.5px]" />
          </label>
        </div>
        <p className="text-[11.5px] leading-relaxed text-faint">
          Kosongkan jadwal agar banner tayang terus selama status aktif.
        </p>

        <div className="flex flex-wrap items-center gap-2.5 border-t border-line pt-4">
          <button suppressHydrationWarning type="submit" className="btn-primary h-11 px-5 text-[13.5px]">
            {submitLabel}
          </button>
          <Link href="/admin/banner" className="btn-ghost h-11 px-4 text-[13px]">
            Kembali
          </Link>
        </div>
      </form>

      <div className="space-y-3">
        <p className="eyebrow">Pratinjau</p>
        <div className="relative overflow-hidden rounded-[28px]">
          {v.imageUrl.trim() ? (
            <div className="absolute inset-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={v.imageUrl.trim()} alt="" aria-hidden="true" className="h-full w-full object-cover" />
              <div className="absolute inset-0 bg-gradient-to-tr from-[#04121b]/92 via-[#04121b]/55 to-transparent" />
            </div>
          ) : (
            <div
              className="absolute inset-0"
              style={{
                background:
                  "radial-gradient(120% 90% at 85% 10%, rgba(147,211,247,0.55) 0%, rgba(147,211,247,0) 55%), radial-gradient(80% 70% at 15% 95%, rgba(0,182,221,0.35) 0%, rgba(0,182,221,0) 60%), linear-gradient(130deg, #062b3d 0%, #0a4f68 48%, #0b6f92 100%)",
              }}
            />
          )}
          <div className="relative flex min-h-[220px] flex-col justify-end gap-2.5 p-5">
            {v.badge.trim() ? (
              <span className="w-fit rounded-full border border-white/25 bg-black/25 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-white backdrop-blur-sm">
                {v.badge}
              </span>
            ) : null}
            <p className="text-[20px] font-bold leading-[1.15] tracking-tight text-white">
              {v.title.trim() || "Judul banner tampil di sini."}
            </p>
            {v.subtitle.trim() ? (
              <p className="text-[12.5px] leading-relaxed text-white/85">{v.subtitle}</p>
            ) : null}
            {hasCta ? (
              <span className="mt-1 inline-flex h-9 w-fit items-center rounded-full bg-white px-4 text-[12px] font-bold text-[#0a2540]">
                {v.ctaLabel}
              </span>
            ) : null}
          </div>
        </div>
        <p className="text-[11.5px] leading-relaxed text-faint">
          Tampilan sebenarnya mengikuti lebar layar. Di ponsel tinggi banner sekitar 220 px, di desktop 360 px.
        </p>
      </div>
    </div>
  );
}
