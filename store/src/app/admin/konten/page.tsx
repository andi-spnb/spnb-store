import Link from "next/link";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import { createFaq, deleteFaq, saveSiteSettings, setFaqStatus, updateFaq } from "../actions";
import { ConfirmSubmit } from "../banner/ConfirmSubmit";

export const metadata: Metadata = { title: "Konten & SEO", robots: { index: false, follow: false } };

const ERROR_TEXT: Record<string, string> = {
  teks: "Semua kolom teks wajib diisi dan tidak boleh melebihi batas karakter.",
  gambar: "URL gambar harus diawali / atau https://",
  whatsapp: "Nomor WhatsApp harus angka, 9 sampai 15 digit, tanpa tanda plus atau spasi.",
  kata: "Maksimal 15 kata kunci, masing-masing paling panjang 40 karakter.",
  faq: "Pertanyaan 8 sampai 160 karakter, jawaban 20 sampai 1200 karakter.",
  batas: "Jumlah FAQ sudah mencapai batas 40. Hapus yang tidak terpakai lebih dulu.",
};

const OK_TEXT: Record<string, string> = {
  "1": "Identitas dan SEO tersimpan. Perubahan tampil di seluruh halaman.",
  faq: "FAQ tersimpan.",
};

export default async function AdminKonten({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  await requireAdmin();
  const { error, ok } = await searchParams;
  const [settings, faqs] = await Promise.all([
    getSiteSettings(),
    prisma.faq.findMany({ orderBy: [{ sort: "asc" }, { createdAt: "asc" }] }),
  ]);

  const activeCount = faqs.filter((f) => f.status === "ACTIVE").length;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-[30px] font-bold tracking-tight">Konten & SEO</h1>
        <p className="mt-1.5 max-w-[680px] text-sm text-muted">
          Identitas toko dipakai pada judul, deskripsi, Open Graph, dan schema.org di seluruh halaman. FAQ dipakai
          halaman /faq, bagian tanya jawab di halaman Makassar, serta schema FAQPage.
        </p>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl border border-danger/30 bg-tone-danger-bg px-3.5 py-2.5 text-[12.5px] text-danger">
          {ERROR_TEXT[error] ?? "Data tidak valid."}
        </p>
      ) : null}
      {ok ? (
        <p role="status" className="rounded-xl border border-line bg-tone-ok-bg px-3.5 py-2.5 text-[12.5px] text-ok">
          {OK_TEXT[ok] ?? "Tersimpan."}
        </p>
      ) : null}

      {/* ---------- Identitas & SEO ---------- */}
      <section className="glass rounded-3xl p-5 md:p-6">
        <h2 className="text-[17px] font-bold">Identitas toko dan SEO</h2>
        <p className="mt-1 text-[12.5px] text-muted">
          Judul halaman memakai pola <code className="rounded bg-surface-2 px-1">judul halaman — nama toko</code>.
        </p>

        <form action={saveSiteSettings} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Nama toko</span>
              <input suppressHydrationWarning name="siteName" defaultValue={settings.siteName} maxLength={60} required className="field" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Tagline</span>
              <input suppressHydrationWarning name="tagline" defaultValue={settings.tagline} maxLength={90} required className="field" />
            </label>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Deskripsi untuk mesin pencari</span>
            <textarea
              suppressHydrationWarning
              name="description"
              defaultValue={settings.description}
              rows={3}
              maxLength={300}
              required
              className="field h-auto py-2.5"
            />
            <span className="mt-1 block text-[11px] text-faint">
              Ideal 140 sampai 165 karakter. Dipakai sebagai meta description dan deskripsi schema toko.
            </span>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Kata kunci</span>
            <textarea
              suppressHydrationWarning
              name="keywords"
              defaultValue={settings.keywords.join(", ")}
              rows={2}
              className="field h-auto py-2.5 font-mono text-[12.5px]"
            />
            <span className="mt-1 block text-[11px] text-faint">
              Pisahkan dengan koma. Maksimal 15, contoh: akun premium murah, netflix murah makassar.
            </span>
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Gambar pratinjau (Open Graph)</span>
              <input suppressHydrationWarning name="ogImage" defaultValue={settings.ogImage} className="field font-mono text-[12.5px]" />
              <span className="mt-1 block text-[11px] text-faint">Rasio 1200x630, diawali / atau https://</span>
            </label>
            <div className="flex items-end">
              <div className="overflow-hidden rounded-xl border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={settings.ogImage} alt="Pratinjau gambar bagikan" className="h-[72px] w-[137px] object-cover" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Kota</span>
              <input suppressHydrationWarning name="city" defaultValue={settings.city} maxLength={60} required className="field" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Provinsi</span>
              <input suppressHydrationWarning name="region" defaultValue={settings.region} maxLength={60} required className="field" />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">WhatsApp dukungan</span>
              <input
                suppressHydrationWarning
                name="whatsapp"
                defaultValue={settings.whatsapp}
                maxLength={20}
                required
                className="field font-mono text-[12.5px]"
              />
              <span className="mt-1 block text-[11px] text-faint">Format 62…, tanpa plus atau spasi.</span>
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[12.5px] font-semibold text-soft">Jam layanan</span>
              <input suppressHydrationWarning name="hours" defaultValue={settings.supportHours} maxLength={60} required className="field" />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 border-t border-line pt-4">
            <button suppressHydrationWarning type="submit" className="btn-primary h-11 px-5 text-[13.5px]">
              Simpan identitas
            </button>
            <Link href="/" target="_blank" className="btn-ghost h-11 px-4 text-[13px]">
              Lihat beranda
            </Link>
            {error || ok ? null : (
              <span className="text-[11.5px] text-faint">Hanya OWNER yang dapat mengubah identitas toko.</span>
            )}
          </div>
        </form>
      </section>

      {/* ---------- FAQ ---------- */}
      <section className="glass rounded-3xl p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-[17px] font-bold">Pertanyaan umum</h2>
            <p className="mt-1 text-[12.5px] text-muted">
              {faqs.length} pertanyaan, {activeCount} tayang. Urutan kecil tampil lebih dulu.
            </p>
          </div>
          <Link href="/faq" target="_blank" className="btn-ghost h-9 px-3.5 text-[12.5px]">
            Lihat halaman FAQ
          </Link>
        </div>

        <form action={createFaq} className="mt-4 space-y-3 rounded-2xl border border-line p-4">
          <p className="text-[12.5px] font-semibold text-soft">Tambah pertanyaan</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[120px_minmax(0,1fr)]">
            <label className="block">
              <span className="mb-1 block text-[11.5px] text-muted">Urutan</span>
              <input suppressHydrationWarning name="sort" type="number" min={0} max={999} defaultValue={faqs.length} className="field" />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11.5px] text-muted">Pertanyaan</span>
              <input suppressHydrationWarning name="question" maxLength={160} required className="field" placeholder="Apakah bisa pesan dari Makassar?" />
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block text-[11.5px] text-muted">Jawaban</span>
            <textarea suppressHydrationWarning name="answer" rows={3} maxLength={1200} required className="field h-auto py-2.5" />
          </label>
          <button suppressHydrationWarning type="submit" className="btn-primary h-10 px-4 text-[13px]">
            Tambah FAQ
          </button>
        </form>

        <div className="mt-5 space-y-3">
          {faqs.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line px-4 py-8 text-center text-[13px] text-muted">
              Belum ada FAQ. Halaman /faq akan menampilkan keadaan kosong.
            </p>
          ) : (
            faqs.map((f) => (
              <details key={f.id} className="group rounded-2xl border border-line">
                <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 marker:content-none">
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider ${
                        f.status === "ACTIVE" ? "bg-tone-ok-bg text-ok" : "bg-surface-2 text-muted"
                      }`}
                    >
                      {f.status === "ACTIVE" ? "Tayang" : "Sembunyi"}
                    </span>
                    <span className="truncate text-[13.5px] font-semibold">{f.question}</span>
                  </span>
                  <span aria-hidden="true" className="shrink-0 text-haze transition group-open:rotate-180">▾</span>
                </summary>

                <div className="border-t border-line p-4">
                  <form action={updateFaq} className="space-y-3">
                    <input suppressHydrationWarning type="hidden" name="faqId" value={f.id} />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[120px_minmax(0,1fr)]">
                      <label className="block">
                        <span className="mb-1 block text-[11.5px] text-muted">Urutan</span>
                        <input suppressHydrationWarning name="sort" type="number" min={0} max={999} defaultValue={f.sort} className="field" />
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-[11.5px] text-muted">Pertanyaan</span>
                        <input suppressHydrationWarning name="question" defaultValue={f.question} maxLength={160} required className="field" />
                      </label>
                    </div>
                    <label className="block">
                      <span className="mb-1 block text-[11.5px] text-muted">Jawaban</span>
                      <textarea suppressHydrationWarning name="answer" defaultValue={f.answer} rows={3} maxLength={1200} required className="field h-auto py-2.5" />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button suppressHydrationWarning type="submit" className="btn-primary h-10 px-4 text-[13px]">
                        Simpan
                      </button>
                    </div>
                  </form>

                  <div className="mt-2 flex flex-wrap gap-2">
                    <form action={setFaqStatus}>
                      <input suppressHydrationWarning type="hidden" name="faqId" value={f.id} />
                      <input suppressHydrationWarning type="hidden" name="status" value={f.status === "ACTIVE" ? "HIDDEN" : "ACTIVE"} />
                      <button suppressHydrationWarning type="submit" className="btn-ghost h-9 px-3.5 text-[12.5px]">
                        {f.status === "ACTIVE" ? "Sembunyikan" : "Tayangkan"}
                      </button>
                    </form>
                    <form action={deleteFaq}>
                      <input suppressHydrationWarning type="hidden" name="faqId" value={f.id} />
                      <ConfirmSubmit message="Hapus pertanyaan ini?" className="btn-ghost h-9 px-3.5 text-[12.5px] text-danger">
                        Hapus
                      </ConfirmSubmit>
                    </form>
                  </div>
                </div>
              </details>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
