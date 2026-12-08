import Link from "next/link";
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ProductCard } from "@/components/ProductCard";
import { getPublishedProducts } from "@/lib/catalog";
import { getActiveFaqs, getSiteSettings } from "@/lib/settings";
import { absoluteUrl, breadcrumbSchema, pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  return pageMetadata({
    settings,
    title: `Akun premium murah untuk mahasiswa ${settings.city}`,
    description: `Beli akun premium Netflix, Spotify, Canva, dan layanan digital lain dari ${settings.city}. Harga transparan, garansi tertulis, bayar QRIS dari e-wallet apa pun, kredensial langsung tampil setelah pembayaran terverifikasi.`,
    path: "/makassar",
    keywords: [
      `akun premium murah ${settings.city.toLowerCase()}`,
      `netflix murah ${settings.city.toLowerCase()}`,
      "spotify premium mahasiswa",
      "canva pro mahasiswa",
      `jual akun premium ${settings.city.toLowerCase()}`,
      "langganan digital murah sulawesi selatan",
    ],
  });
}

const LANGKAH = [
  {
    n: "01",
    t: "Pilih produk dan varian",
    d: "Bandingkan durasi dan harga di katalog. Varian satu bulan cocok untuk mencoba, durasi panjang lebih hemat per bulan.",
  },
  {
    n: "02",
    t: "Bayar dengan QRIS",
    d: "Satu kode untuk seluruh pesanan. Bisa dipindai dari GoPay, OVO, DANA, ShopeePay, atau m-banking apa pun yang mendukung QRIS.",
  },
  {
    n: "03",
    t: "Ambil kredensial",
    d: "Setelah pembayaran terverifikasi, kredensial muncul di halaman pesanan dan langsung bisa dipakai. Tidak perlu kirim bukti transfer.",
  },
];

const ALASAN = [
  {
    t: "Harga ditampilkan apa adanya",
    d: "Biaya layanan 0,7% sudah termasuk dalam harga yang tertera. Tidak ada biaya tersembunyi saat checkout.",
  },
  {
    t: "Garansi tertulis per produk",
    d: "Setiap produk mencantumkan masa garansi. Klaim diajukan dari halaman pesanan dan ditindaklanjuti admin.",
  },
  {
    t: "Kredensial terenkripsi",
    d: "Data akun disimpan terenkripsi dan hanya tampil untuk akun pembeli. Setiap pembukaan tercatat di log audit.",
  },
  {
    t: "Dukungan jam WITA",
    d: "Admin aktif pada jam operasional dengan zona waktu yang sama seperti Anda, jadi balasan tidak molor karena beda zona.",
  },
];

export default async function MakassarPage() {
  const [settings, faqs, termurah] = await Promise.all([
    getSiteSettings(),
    getActiveFaqs(),
    getPublishedProducts({ sort: "murah", perPage: 4 }),
  ]);

  const faqPilihan = faqs.slice(0, 4);
  const crumbs = breadcrumbSchema([
    { name: "Beranda", path: "/" },
    { name: `Belanja dari ${settings.city}`, path: "/makassar" },
  ]);
  const localSchema = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: `Akun premium murah untuk mahasiswa ${settings.city}`,
    url: absoluteUrl("/makassar"),
    inLanguage: "id-ID",
    about: {
      "@type": "Service",
      serviceType: "Penjualan akun dan lisensi digital",
      provider: { "@id": `${absoluteUrl("/")}#store` },
      areaServed: [
        { "@type": "City", name: settings.city },
        { "@type": "AdministrativeArea", name: settings.region },
        { "@type": "Country", name: "Indonesia" },
      ],
      availableChannel: {
        "@type": "ServiceChannel",
        serviceUrl: absoluteUrl("/katalog"),
        servicePhone: `+${settings.whatsapp}`,
      },
    },
  };

  return (
    <div className="mx-auto max-w-[1120px] px-5 py-8 md:px-10 md:py-12">
      <JsonLd data={crumbs} />
      <JsonLd data={localSchema} />

      <Breadcrumbs items={[{ name: "Beranda", href: "/" }, { name: `Belanja dari ${settings.city}` }]} />

      <header className="mt-4 max-w-[760px]">
        <p className="eyebrow">Lokal · {settings.city}, {settings.region}</p>
        <h1 className="mt-2 text-[30px] font-bold leading-[1.15] tracking-tight md:text-[42px]">
          Akun premium murah untuk mahasiswa {settings.city}
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed text-soft md:text-[15px]">
          Netflix, Spotify, Canva, sampai alat AI: semuanya bisa dibeli satuan tanpa langganan setahun penuh. Semua
          produk dikirim sebagai kredensial digital di halaman pesanan, jadi pembeli dari {settings.city} dan seluruh
          Indonesia mendapat proses yang sama tanpa biaya kirim.
        </p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          <Link href="/katalog" className="btn-primary inline-flex h-11 items-center px-5 text-[13.5px]">
            Lihat katalog
          </Link>
          <a
            href={`https://wa.me/${settings.whatsapp}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-ghost inline-flex h-11 items-center px-5 text-[13.5px]"
          >
            Tanya admin
          </a>
        </div>
        <p className="mt-3 text-[12px] text-faint">
          Jam layanan {settings.supportHours} · pelanggan dari {settings.city}, Gowa, Maros, Takalar, dan kota lain di
          Indonesia
        </p>
      </header>

      <section className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {ALASAN.map((a) => (
          <div key={a.t} className="glass rounded-2xl p-4">
            <p className="text-[14px] font-bold leading-snug">{a.t}</p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">{a.d}</p>
          </div>
        ))}
      </section>

      {termurah.products.length > 0 ? (
        <section className="mt-12">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-[22px] font-bold tracking-tight md:text-[26px]">Mulai dari harga terkecil</h2>
              <p className="mt-1 text-[13px] text-muted">
                Pilihan hemat untuk mahasiswa yang butuh satu atau dua layanan saja.
              </p>
            </div>
            <Link href="/katalog?urut=murah" className="hidden shrink-0 whitespace-nowrap text-sm font-semibold text-haze hover:text-fg sm:block">
              Semua termurah →
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
            {termurah.products.map((p) => (
              <ProductCard key={p.id} p={p} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-12">
        <h2 className="text-[22px] font-bold tracking-tight md:text-[26px]">Tiga langkah, tanpa chat admin</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
          {LANGKAH.map((l) => (
            <div key={l.n} className="glass rounded-2xl p-5">
              <p className="text-[11.5px] font-bold tracking-[0.14em] text-haze">{l.n}</p>
              <p className="mt-2 text-[15px] font-bold">{l.t}</p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{l.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <h2 className="text-[22px] font-bold tracking-tight md:text-[26px]">Cocok untuk ritme kuliah</h2>
          <div className="mt-3 space-y-3 text-[13.5px] leading-relaxed text-soft">
            <p>
              Mahasiswa biasanya butuh akun premium untuk hal yang spesifik: Canva untuk tugas desain, Spotify untuk
              menemani belajar, atau layanan AI untuk merapikan tulisan. Karena bisa dibeli per varian, Anda tidak perlu
              membayar setahun untuk pemakaian satu semester.
            </p>
            <p>
              Varian akun bersama juga tersedia untuk satu tim atau satu kelompok tugas. Periksa jumlah profil atau
              perangkat yang diizinkan pada halaman produk sebelum membeli, supaya tidak bentrok saat dipakai bersama.
            </p>
            <p>
              Untuk pembayaran, QRIS bisa dipindai dari e-wallet yang sudah Anda pakai sehari-hari. Tidak perlu kartu
              kredit atau rekening khusus.
            </p>
          </div>
        </div>
        <div className="glass rounded-3xl p-5">
          <p className="eyebrow">Ringkasan</p>
          <ul className="mt-3 space-y-2.5 text-[13px] leading-relaxed text-soft">
            <li className="flex gap-2.5">
              <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-haze" />
              <span>Pembayaran QRIS, biaya layanan sudah termasuk</span>
            </li>
            <li className="flex gap-2.5">
              <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-haze" />
              <span>Kredensial tampil otomatis setelah pembayaran terverifikasi</span>
            </li>
            <li className="flex gap-2.5">
              <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-haze" />
              <span>Garansi tertulis per produk, klaim dari halaman pesanan</span>
            </li>
            <li className="flex gap-2.5">
              <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-haze" />
              <span>Tidak ada biaya kirim karena produk digital</span>
            </li>
          </ul>
          <Link href="/garansi" className="mt-4 inline-flex min-h-[34px] shrink-0 items-center whitespace-nowrap text-[12.5px] font-semibold text-haze hover:text-fg">
            Baca ketentuan garansi →
          </Link>
        </div>
      </section>

      {faqPilihan.length > 0 ? (
        <section className="mt-12">
          <h2 className="text-[22px] font-bold tracking-tight md:text-[26px]">Sering ditanyakan pembeli {settings.city}</h2>
          <div className="glass mt-4 divide-y divide-line rounded-3xl px-5 py-2 md:px-6">
            {faqPilihan.map((f) => (
              <details key={f.id} className="group py-4">
                <summary className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4 text-[14px] font-semibold marker:content-none">
                  {f.question}
                  <span aria-hidden="true" className="text-haze transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2 text-[13px] leading-relaxed text-soft">{f.answer}</p>
              </details>
            ))}
          </div>
          <Link href="/faq" className="mt-4 inline-flex min-h-[34px] shrink-0 items-center whitespace-nowrap text-[12.5px] font-semibold text-haze hover:text-fg">
            Semua pertanyaan umum →
          </Link>
        </section>
      ) : null}

      <section className="glass mt-12 rounded-3xl p-6 md:p-8">
        <h2 className="text-[20px] font-bold tracking-tight md:text-[24px]">Siap mulai dari {settings.city}?</h2>
        <p className="mt-2 max-w-[560px] text-[13.5px] leading-relaxed text-soft">
          Pilih produk, bayar dengan QRIS, dan kredensial tampil di halaman pesanan. Bila ragu memilih varian, admin
          siap membantu pada jam {settings.supportHours}.
        </p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <Link href="/katalog" className="btn-primary inline-flex h-11 items-center px-5 text-[13.5px]">
            Buka katalog
          </Link>
          <Link href="/artikel" className="btn-ghost inline-flex h-11 items-center px-5 text-[13.5px]">
            Baca panduan
          </Link>
        </div>
      </section>
    </div>
  );
}
