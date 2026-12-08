import Link from "next/link";
import { getActiveBanners } from "@/lib/banners";
import { getLatestArticles } from "@/lib/articles";
import { ArticleCard } from "@/components/ArticleCard";
import { getSiteSettings } from "@/lib/settings";
import { getFeaturedProducts, getPublishedCategories } from "@/lib/catalog";
import { ProductCard } from "@/components/ProductCard";
import { HeroBanner } from "@/components/HeroBanner";
import { IconPackage, IconQr, IconSearch, IconShield } from "@/components/icons";
import { MobileSearch } from "@/components/Header";
import { CategoryChips } from "@/components/CategoryChips";

const STEPS = [
  {
    n: "01",
    t: "Pilih produk dan varian",
    d: "Bandingkan varian, durasi, dan harga yang tampil apa adanya. Tambahkan pilihan Anda ke keranjang.",
  },
  {
    n: "02",
    t: "Bayar dengan QRIS",
    d: "Satu kode QRIS untuk seluruh pesanan, berlaku 15 menit. Pembayaran diverifikasi otomatis oleh penyedia pembayaran.",
  },
  {
    n: "03",
    t: "Ambil kredensial",
    d: "Begitu pembayaran terkonfirmasi, kredensial akun muncul di halaman pesanan dan langsung bisa dipakai.",
  },
];

const REASONS = [
  {
    Icon: IconShield,
    t: "Garansi tertulis",
    d: "Setiap produk mencantumkan masa garansi. Klaim diajukan dari halaman pesanan dan ditindaklanjuti admin.",
  },
  {
    Icon: IconQr,
    t: "Pembayaran aman",
    d: "QRIS dari e-wallet atau m-banking apa pun. Status pesanan hanya berubah setelah dana terverifikasi.",
  },
  {
    Icon: IconPackage,
    t: "Pengiriman otomatis",
    d: "Produk otomatis terkirim dalam hitungan menit. Produk khusus diproses admin pada jam operasional.",
  },
];

export default async function Home() {
  const [banners, featured, categories, articles] = await Promise.all([
    getActiveBanners(),
    getFeaturedProducts(4),
    getPublishedCategories(),
    getLatestArticles(3),
  ]);
  const settings = await getSiteSettings();

  return (
    <>
      <MobileSearch />
      <div className="mx-auto max-w-[1280px] px-5 md:px-10">
        {banners.length > 0 ? (
          <div className="pt-5 md:pt-8">
            <HeroBanner banners={banners} />
          </div>
        ) : null}

        <section className="py-8 md:py-10">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="eyebrow">Katalog</p>
              <h2 className="mt-2 max-w-[620px] text-[26px] font-bold leading-[1.15] tracking-tight md:text-[34px]">
                Akses layanan digital favorit Anda, satu tempat.
              </h2>
              <p className="mt-2 max-w-[520px] text-[13px] leading-relaxed text-muted">
                Netflix, Spotify, Canva, sampai alat AI: pilih varian, bayar QRIS, kredensial terkirim otomatis.
              </p>
            </div>
            <form action="/katalog" className="flex w-full max-w-[420px] items-center gap-2 rounded-full border border-line-strong bg-surface p-2 pl-4">
              <IconSearch className="h-[18px] w-[18px] shrink-0 text-muted" />
              <input suppressHydrationWarning
                name="q"
                placeholder="Cari produk, mis. Netflix, Spotify…"
                aria-label="Cari produk"
                className="w-full bg-transparent text-[14px] outline-none placeholder:text-faint"
              />
              <button suppressHydrationWarning type="submit" className="btn-primary h-9 shrink-0 px-5 text-[13px]">
                Cari
              </button>
            </form>
          </div>
          <div className="mt-5">
            <CategoryChips categories={categories} />
          </div>
        </section>

        {featured.length > 0 ? (
          <section className="pb-4">
            <div className="mb-5 flex items-end justify-between gap-4">
              <h2 className="text-[22px] font-bold tracking-tight md:text-2xl">Produk pilihan</h2>
              <Link href="/katalog" className="inline-flex min-h-[34px] shrink-0 items-center whitespace-nowrap text-sm font-semibold text-haze hover:text-fg">
                Semua produk →
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {featured.map((p) => (
                <ProductCard key={p.slug} p={p} />
              ))}
            </div>
          </section>
        ) : (
          <section className="pb-4">
            <div className="rounded-3xl border border-dashed border-line px-6 py-12 text-center">
              <p className="text-[15px] font-semibold">Katalog sedang disiapkan.</p>
              <p className="mt-1.5 text-[13px] text-muted">Produk yang sudah terbit akan tampil di sini.</p>
            </div>
          </section>
        )}

        {articles.length > 0 ? (
          <section className="pb-8">
            <div className="mb-5 flex items-end justify-between gap-4">
              <div>
                <h2 className="text-[22px] font-bold tracking-tight md:text-2xl">Artikel terbaru</h2>
                <p className="mt-1 hidden text-[13px] text-muted sm:block">Panduan singkat sebelum Anda membeli.</p>
              </div>
              <Link href="/artikel" className="inline-flex min-h-[34px] shrink-0 items-center whitespace-nowrap text-sm font-semibold text-haze hover:text-fg">
                Semua artikel →
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {articles.map((a) => (
                <ArticleCard key={a.id} article={a} />
              ))}
            </div>
          </section>
        ) : null}

        <section id="cara-beli" className="py-8">
          <h2 className="text-[22px] font-bold tracking-tight md:text-2xl">Cara berbelanja</h2>
          <p className="mt-1.5 text-[13.5px] text-muted">Tiga langkah, tanpa perlu chat admin untuk memesan.</p>
          <ol className="mt-5 grid gap-4 md:grid-cols-3">
            {STEPS.map((s) => (
              <li key={s.n} className="glass rounded-3xl p-5">
                <span className="text-[12px] font-bold tabular-nums tracking-widest text-haze">{s.n}</span>
                <p className="mt-2 text-[15px] font-bold">{s.t}</p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{s.d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="pb-10">
          <div className="glass overflow-hidden rounded-3xl">
            <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-[1.15fr_1fr] md:p-8">
              <div>
                <p className="eyebrow">Mahasiswa {settings.city}</p>
                <h2 className="mt-2 text-[22px] font-bold leading-snug tracking-tight md:text-[28px]">
                  Beli satuan, bayar QRIS, langsung dipakai
                </h2>
                <p className="mt-2.5 max-w-[520px] text-[13.5px] leading-relaxed text-soft">
                  Tidak perlu langganan setahun untuk kebutuhan satu semester. Pilih varian durasi pendek, bayar dari
                  e-wallet yang sudah Anda pakai, dan kredensial tampil di halaman pesanan. Semua produk digital, jadi
                  pemesan dari {settings.city} maupun kota lain mendapat proses yang sama tanpa biaya kirim.
                </p>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <Link href="/makassar" className="btn-primary inline-flex h-11 w-full items-center justify-center px-5 text-[13px] sm:w-auto">
                    Info untuk {settings.city}
                  </Link>
                  <Link href="/katalog?urut=murah" className="btn-ghost inline-flex h-11 w-full items-center justify-center px-5 text-[13px] sm:w-auto">
                    Urutkan dari termurah
                  </Link>
                </div>
              </div>
              <ul className="grid grid-cols-1 gap-2.5 self-center sm:grid-cols-2 md:grid-cols-1">
                {[
                  `Layanan ${settings.supportHours}`,
                  "Harga sudah termasuk biaya layanan 0,7%",
                  "Garansi tertulis, klaim dari halaman pesanan",
                  "Kredensial terenkripsi dan akses tercatat",
                ].map((t) => (
                  <li key={t} className="flex items-start gap-2.5 rounded-2xl border border-line px-3.5 py-3">
                    <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-haze" />
                    <span className="text-[12.5px] leading-relaxed text-soft">{t}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="pt-4 pb-12">
          <h2 className="text-[22px] font-bold tracking-tight md:text-2xl">Mengapa memilih SPNB STORE</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {REASONS.map(({ Icon, t, d }) => (
              <div key={t} className="glass rounded-3xl p-5">
                <span className="grid h-10 w-10 place-items-center rounded-2xl border border-line-strong bg-surface-2">
                  <Icon className="h-5 w-5 text-haze" />
                </span>
                <p className="mt-3 text-[15px] font-bold">{t}</p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{d}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
