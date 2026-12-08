"use client";

import Link from "next/link";
import { useState } from "react";

export type ArticleValues = {
  title: string;
  slug: string;
  tag: string;
  excerpt: string;
  content: string;
  coverUrl: string;
  publishedAt: string;
};

export const EMPTY_ARTICLE: ArticleValues = {
  title: "",
  slug: "",
  tag: "",
  excerpt: "",
  content: "",
  coverUrl: "",
  publishedAt: "",
};

const ERROR_TEXT: Record<string, string> = {
  judul: "Judul wajib 8 sampai 120 karakter.",
  ringkasan: "Ringkasan wajib 20 sampai 300 karakter.",
  isi: "Isi artikel minimal 120 karakter.",
  topik: "Topik maksimal 24 karakter.",
  slug: "Slug tidak valid, gunakan huruf, angka, atau tanda hubung.",
  sampul: "URL sampul harus diawali / atau https://",
  tanggal: "Tanggal tayang tidak valid.",
  duplikat: "Slug sudah dipakai artikel lain. Ubah slug atau judul.",
};

export function ArticleForm({
  action,
  initial,
  articleId,
  submitLabel,
  error,
  saved,
}: {
  action: (formData: FormData) => void | Promise<void>;
  initial: ArticleValues;
  articleId?: string;
  submitLabel: string;
  error?: string;
  saved?: boolean;
}) {
  const [v, setV] = useState<ArticleValues>(initial);
  const set = (key: keyof ArticleValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setV((prev) => ({ ...prev, [key]: e.target.value }));

  const errorText = error ? ERROR_TEXT[error] ?? "Data artikel tidak valid." : "";

  return (
    <form action={action} className="glass space-y-4 rounded-3xl p-5 md:p-6">
      {articleId ? <input suppressHydrationWarning type="hidden" name="articleId" value={articleId} /> : null}

      {errorText ? (
        <p role="alert" className="rounded-xl border border-danger/30 bg-tone-danger-bg px-3.5 py-2.5 text-[12.5px] text-danger">
          {errorText}
        </p>
      ) : null}
      {saved ? (
        <p role="status" className="rounded-xl border border-line bg-tone-ok-bg px-3.5 py-2.5 text-[12.5px] text-ok">
          Artikel tersimpan.
        </p>
      ) : null}

      <label className="block">
        <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Judul</span>
        <input
          suppressHydrationWarning
          name="title"
          value={v.title}
          onChange={set("title")}
          maxLength={120}
          required
          className="field"
          placeholder="Cara memilih varian Netflix yang tepat"
        />
        <span className="mt-1 block text-[11px] text-faint">{v.title.length}/120 karakter</span>
      </label>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Slug</span>
          <input
            suppressHydrationWarning
            name="slug"
            value={v.slug}
            onChange={set("slug")}
            className="field font-mono text-[12.5px]"
            placeholder="otomatis dari judul"
          />
          <span className="mt-1 block text-[11px] text-faint">Kosongkan untuk dibuat otomatis.</span>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Topik</span>
          <input
            suppressHydrationWarning
            name="tag"
            value={v.tag}
            onChange={set("tag")}
            maxLength={24}
            className="field"
            placeholder="Panduan"
          />
          <span className="mt-1 block text-[11px] text-faint">Dipakai sebagai filter di /artikel.</span>
        </label>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Ringkasan</span>
        <textarea
          suppressHydrationWarning
          name="excerpt"
          value={v.excerpt}
          onChange={set("excerpt")}
          rows={2}
          maxLength={300}
          className="field h-auto py-2.5"
          placeholder="Satu atau dua kalimat yang tampil di kartu artikel dan hasil pencarian."
        />
        <span className="mt-1 block text-[11px] text-faint">{v.excerpt.length}/300 karakter</span>
      </label>

      <label className="block">
        <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Isi artikel</span>
        <textarea
          suppressHydrationWarning
          name="content"
          value={v.content}
          onChange={set("content")}
          rows={16}
          className="field h-auto py-3 font-mono text-[12.5px] leading-relaxed"
          placeholder={"## Judul bagian\nParagraf biasa.\n\n- butir daftar\n- butir lain\n\n**Tebal** dan [tautan](/katalog)."}
        />
        <span className="mt-1.5 block text-[11px] leading-relaxed text-faint">
          Penanda yang didukung: <code className="rounded bg-surface-2 px-1">## Judul</code>,{" "}
          <code className="rounded bg-surface-2 px-1">### Subjudul</code>,{" "}
          <code className="rounded bg-surface-2 px-1">- butir</code>,{" "}
          <code className="rounded bg-surface-2 px-1">1. bernomor</code>,{" "}
          <code className="rounded bg-surface-2 px-1">&gt; kutipan</code>,{" "}
          <code className="rounded bg-surface-2 px-1">**tebal**</code>,{" "}
          <code className="rounded bg-surface-2 px-1">[teks](/tautan)</code>. HTML mentah tidak dirender.
        </span>
      </label>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Gambar sampul</span>
          <input
            suppressHydrationWarning
            name="coverUrl"
            value={v.coverUrl}
            onChange={set("coverUrl")}
            className="field font-mono text-[12.5px]"
            placeholder="/assets/sky-wide.webp atau https://…"
            list="artikel-aset"
          />
          <datalist id="artikel-aset">
            <option value="/assets/sky-wide.webp" />
            <option value="/assets/sky-phone.webp" />
          </datalist>
          <span className="mt-1 block text-[11px] text-faint">Kosongkan untuk latar gradasi otomatis.</span>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Tanggal tayang</span>
          <input
            suppressHydrationWarning
            name="publishedAt"
            value={v.publishedAt}
            onChange={set("publishedAt")}
            type="datetime-local"
            className="field text-[12.5px]"
          />
          <span className="mt-1 block text-[11px] text-faint">Kosongkan agar diisi saat artikel ditayangkan.</span>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 border-t border-line pt-4">
        <button suppressHydrationWarning type="submit" className="btn-primary h-11 px-5 text-[13.5px]">
          {submitLabel}
        </button>
        <Link href="/admin/artikel" className="btn-ghost h-11 px-4 text-[13px]">
          Kembali
        </Link>
      </div>
    </form>
  );
}
