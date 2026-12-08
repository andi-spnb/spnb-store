import "dotenv/config";
import { PrismaClient, Prisma } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

// Seed nilai awal: parameter sistem app_settings (docs/03 bagian 5.4).
// Kategori dan katalog diisi lewat sinkronisasi + admin, bukan seed.

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL wajib diisi");

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const SETTINGS: Record<string, Prisma.InputJsonValue> = {
  fee_rate: 0.993, // bagian harga yang diterima setelah biaya QRIS (0.7%)
  fee_fixed: 500, // biaya tetap per transaksi (rupiah)
  margin_min: 0.15, // margin minimum (15% dari modal)
  rounding_step: 100, // pembulatan harga jual
  stock_low_threshold: 5, // badge "Terbatas"
  sync_interval_sec: 60, // docs/02 bagian 5
  stale_catalog_minutes: 5, // checkout ditutup bila katalog basi
  payment_minutes: 15, // masa bayar QRIS
  daily_sales_limit: 0, // 0 = tanpa batas (batas_penjualan_harian)
  display_timezone: "Asia/Jakarta",
  fulfill_rate_per_min: 18, // docs/03 bagian 7: di bawah batas 20/menit supplier

  // Identitas dan SEO toko (D-82), diubah admin lewat /admin/konten.
  site_name: "SPNB STORE",
  site_tagline: "Produk digital premium, harga mahasiswa",
  seo_description:
    "SPNB STORE menyediakan produk digital berkualitas premium dengan harga terjangkau. Akses mudah ke Netflix, Spotify, dan layanan digital lainnya dengan pelayanan terpercaya.",
  seo_keywords: [
    "akun premium murah",
    "netflix murah makassar",
    "spotify premium murah",
    "canva pro murah",
    "akun premium mahasiswa",
    "langganan digital murah",
    "spnb store",
  ],
  seo_og_image: "/assets/og.png",
  store_city: "Makassar",
  store_region: "Sulawesi Selatan",
  support_whatsapp: "628557573123",
  support_hours: "09.00 - 22.00 WITA",
};

// FAQ awal (D-81). Isi mengikuti perilaku sistem yang sebenarnya.
const FAQS: { question: string; answer: string }[] = [
  {
    question: "Bagaimana cara memesan?",
    answer:
      "Pilih produk dan varian yang Anda butuhkan, masukkan ke keranjang, lalu lanjutkan ke checkout. Seluruh pesanan dibayar dengan satu kode QRIS.",
  },
  {
    question: "Metode pembayaran apa saja?",
    answer:
      "Pembayaran hanya melalui QRIS, sehingga bisa dipindai dari e-wallet maupun m-banking apa pun. Biaya layanan 0,7% sudah termasuk dalam harga yang tampil.",
  },
  {
    question: "Kapan pesanan diproses?",
    answer:
      "Setelah pembayaran terverifikasi oleh penyedia pembayaran, item masuk antrean pengiriman. Kredensial muncul di halaman pesanan dan status tiap item dapat dipantau.",
  },
  {
    question: "Berapa lama pesanan sampai?",
    answer:
      "Produk otomatis dikirim ke halaman pesanan segera setelah pembayaran terverifikasi, umumnya dalam hitungan menit. Produk khusus yang diproses manual menunggu admin pada jam operasional.",
  },
  {
    question: "Apakah bisa pesan dari Makassar atau kota lain?",
    answer:
      "Bisa. Seluruh produk dikirim dalam bentuk kredensial digital di halaman pesanan, jadi pembeli dari Makassar maupun kota lain di Indonesia mendapat proses yang sama, tanpa biaya kirim.",
  },
  {
    question: "Apakah produk dijamin original?",
    answer:
      "Produk berasal dari pemasok resmi yang bekerja sama dengan kami. Setiap produk memiliki masa garansi tertulis, dan klaim dapat diajukan langsung dari halaman pesanan.",
  },
  {
    question: "Bagaimana bila stok habis setelah saya membayar?",
    answer:
      "Item masuk antrean penanganan admin. Anda dapat menunggu restock, memilih varian pengganti, atau meminta pengembalian dana sesuai kebijakan.",
  },
  {
    question: "Bagaimana cara mengajukan klaim garansi?",
    answer:
      "Buka detail pesanan, pilih item yang bermasalah, lalu tekan Ajukan klaim garansi. Klaim dapat diajukan selama masa garansi masih berjalan.",
  },
  {
    question: "Apakah harga bisa lebih murah untuk mahasiswa?",
    answer:
      "Harga di toko sudah ditetapkan serendah mungkin, jadi tidak ada kode khusus mahasiswa. Untuk pemakaian hemat, pilih varian durasi pendek lebih dulu, misalnya satu bulan, atau akun bersama untuk satu tim.",
  },
  {
    question: "Apakah kredensial dikirim lewat WhatsApp?",
    answer:
      "Tidak. Kredensial hanya tampil di halaman pesanan milik Anda dan tersimpan terenkripsi. WhatsApp kami gunakan untuk notifikasi status pesanan.",
  },
  {
    question: "Apakah data saya aman?",
    answer:
      "Kredensial akun disimpan terenkripsi dan setiap pembukaan kredensial tercatat pada log audit. Kami tidak menjual atau membagikan data Anda kepada pihak lain.",
  },
  {
    question: "Bisa hubungi admin lewat apa?",
    answer:
      "WhatsApp pada nomor yang tertera di footer dan halaman kontak. Sertakan nomor pesanan agar penanganan lebih cepat.",
  },
];

// Kategori awal agar produk hasil sinkronisasi bisa dikelompokkan admin.
const CATEGORIES: { name: string; slug: string }[] = [
  { name: "Streaming", slug: "streaming" },
  { name: "Desain", slug: "desain" },
  { name: "AI", slug: "ai" },
  { name: "Produktivitas", slug: "produktivitas" },
  { name: "Editing", slug: "editing" },
  { name: "Musik", slug: "musik" },
  { name: "Pendidikan", slug: "pendidikan" },
  { name: "Lainnya", slug: "lainnya" },
];

// Banner beranda awal agar storefront tidak kosong (D-77).
const BANNERS = [
  {
    badge: "SPNB STORE",
    title: "Produk digital premium dengan harga terjangkau.",
    subtitle:
      "SPNB STORE menyediakan produk digital berkualitas premium dengan harga terjangkau. Akses mudah ke Netflix, Spotify, dan layanan digital lainnya dengan pelayanan terpercaya.",
    ctaLabel: "Lihat katalog",
    ctaHref: "/katalog",
    sort: 1,
  },
  {
    badge: "Garansi",
    title: "Belanja tenang, garansi jelas.",
    subtitle:
      "Setiap produk punya masa garansi tertulis dan bisa diklaim langsung dari halaman pesanan. Tanpa proses berbelit, tanpa biaya tambahan.",
    ctaLabel: "Baca ketentuan garansi",
    ctaHref: "/garansi",
    sort: 2,
  },
];

// Tiga artikel awal (D-80). Isi faktual, tanpa angka atau klaim karangan.
const ARTICLES = [
  {
    slug: "memilih-varian-akun-premium",
    title: "Cara memilih varian akun premium yang sesuai kebutuhan",
    excerpt:
      "Durasi, jumlah profil, dan jenis akses menentukan harga. Panduan singkat menyamakan pilihan Anda dengan pemakaian sehari-hari.",
    tag: "Panduan",
    content: `Banyak produk digital dijual dalam beberapa varian. Selisih harga biasanya berasal dari tiga hal: durasi aktif, jumlah pengguna, dan apakah akun berupa akun penuh atau tautan undangan.

## Tiga hal yang menentukan pilihan

1. **Durasi**: pakai satu bulan bila Anda hanya perlu menyelesaikan satu proyek, dan ambil durasi lebih panjang bila pemakaian rutin. Harga per bulan umumnya lebih murah pada durasi panjang.
2. **Jumlah pengguna**: akun bersama dipakai beberapa orang sekaligus, sedangkan akun privat hanya untuk Anda. Periksa berapa profil atau perangkat yang diizinkan pada varian tersebut.
3. **Cara masuk**: akun penuh memberi Anda email dan kata sandi, sedangkan tautan undangan menambahkan akun Anda ke paket keluarga. Keduanya sah, tetapi aturan garansinya berbeda.

## Yang perlu diperiksa sebelum membayar

- Nama varian dan durasi pada halaman produk sudah sesuai kebutuhan Anda.
- Stok tampil tersedia, bukan "Habis".
- Masa garansi pada halaman produk dipahami, termasuk hal yang tidak dicakup.

> Jika ragu, pilih varian durasi pendek lebih dulu. Setelah cocok, Anda dapat membeli durasi panjang pada pesanan berikutnya.

Semua varian yang tampil di toko berasal dari pemasok yang bekerja sama dengan kami, dan setiap produk mencantumkan masa garansi tertulis. Bila akun bermasalah selama masa garansi, klaim diajukan dari halaman pesanan. Lihat juga [ketentuan garansi](/garansi) dan [katalog](/katalog).`,
  },
  {
    slug: "memahami-garansi-dan-klaim",
    title: "Memahami masa garansi dan cara mengajukan klaim",
    excerpt:
      "Garansi dihitung sejak pembayaran terverifikasi. Ketahui apa yang dicakup, apa yang tidak, dan langkah mengajukan klaim dari halaman pesanan.",
    tag: "Garansi",
    content: `Garansi adalah bagian yang paling sering ditanyakan setelah pembelian. Di SPNB STORE, setiap produk mencantumkan masa garansinya sendiri pada halaman produk.

## Sejak kapan garansi berjalan

Masa garansi dihitung sejak pembayaran terverifikasi oleh penyedia pembayaran, bukan sejak akun dipakai. Tanggal dan masa berlaku juga tercatat pada item di halaman pesanan Anda.

## Kendala yang dicakup

- Akun tidak bisa diakses sejak awal setelah kredensial diterima.
- Akun berubah kata sandi atau data profil tanpa sebab yang jelas.
- Kendala akses lain yang timbul selama masa garansi berjalan.

## Di luar cakupan

- Mengubah email, kata sandi, atau data profil akun yang dibeli.
- Memakai akun untuk aktivitas yang melanggar ketentuan layanan.
- Kendala yang muncul setelah masa garansi berakhir.

## Cara mengajukan klaim

1. Buka **Pesanan**, lalu pilih pesanan yang bermasalah.
2. Pada item terkait, tekan **Ajukan klaim garansi**.
3. Jelaskan kendala yang Anda alami, lalu kirim.

Klaim yang disetujui diganti dengan akun sesuai varian, atau dananya dikembalikan sesuai kebijakan. Setiap keputusan beserta alasannya tercatat di sistem. Rincian lengkap ada di [halaman garansi](/garansi).`,
  },
  {
    slug: "alur-pembayaran-qris",
    title: "Pembayaran QRIS: dari scan sampai kredensial terkirim",
    excerpt:
      "Satu kode QRIS untuk seluruh pesanan, berlaku lima belas menit. Berikut urutan yang terjadi setelah Anda menekan tombol bayar.",
    tag: "Pembayaran",
    content: `Pembayaran di toko ini memakai QRIS. Satu kode mewakili seluruh isi pesanan, dan biaya layanan 0,7% sudah termasuk dalam harga yang tampil.

## Urutan prosesnya

1. **Pesanan dibuat**: harga dihitung ulang dari data toko, stok dan saldo pemasok diperiksa, lalu satu kode QRIS diterbitkan.
2. **Anda memindai dan membayar** dari aplikasi e-wallet atau m-banking apa pun yang mendukung QRIS.
3. **Status diperiksa otomatis**: toko menanyakan status pembayaran ke penyedia pembayaran, bukan mengandalkan bukti transfer.
4. **Kredensial tampil** di halaman pesanan begitu pembayaran terkonfirmasi dengan nominal yang sama persis.

## Batas waktu dan pembatalan

Kode QRIS berlaku lima belas menit. Pesanan yang belum dibayar hingga batas waktu otomatis dibatalkan tanpa biaya, dan Anda bisa membuat pesanan baru. Pesanan yang belum dibayar juga bisa dibatalkan sendiri dari halaman pembayaran.

> Bukti transfer atau tangkapan layar bukan dasar pengiriman produk. Status hanya berubah setelah penyedia pembayaran mengonfirmasi dana masuk.

Bila nominal yang dibayar berbeda, pesanan ditandai untuk pemeriksaan admin dan tidak diproses otomatis. Pertanyaan lain ada di [pertanyaan umum](/faq).`,
  },
];

const alerts: { severity: "INFO" | "WARN" | "CRITICAL"; type: string; message: string }[] = [];

async function main() {
  try {
    for (const [key, value] of Object.entries(SETTINGS)) {
    await prisma.appSetting.upsert({
      where: { key },
      create: { key, value },
      update: {}, // seed tidak menimpa nilai yang sudah diubah admin
    });
  }
    console.log(`app_settings siap (${Object.keys(SETTINGS).length} parameter).`);

    for (const [i, c] of CATEGORIES.entries()) {
    await prisma.category.upsert({
      where: { slug: c.slug },
      create: { name: c.name, slug: c.slug, sort: i + 1 },
      update: {},
    });
  }
    console.log(`kategori siap (${CATEGORIES.length}).`);

    const bannerCount = await prisma.banner.count();
    if (bannerCount === 0) {
      for (const b of BANNERS) {
        await prisma.banner.create({ data: b });
      }
    }
    console.log(`banner siap (${BANNERS.length}).`);

    const articleCount = await prisma.article.count();
    if (articleCount === 0) {
      const owner = await prisma.user.findFirst({ where: { role: "OWNER" }, orderBy: { createdAt: "asc" } });
      for (const a of ARTICLES) {
        await prisma.article.create({
          data: {
            ...a,
            status: "PUBLISHED",
            publishedAt: new Date(),
            authorId: owner?.id ?? null,
          },
        });
      }
    }
    console.log(`artikel siap (${ARTICLES.length}).`);

    const faqCount = await prisma.faq.count();
    if (faqCount === 0) {
      await prisma.faq.createMany({
        data: FAQS.map((f, i) => ({ ...f, sort: i, status: "ACTIVE" as const })),
      });
    }
    console.log(`faq siap (${FAQS.length}).`);
  } catch (error) {
    alerts.push({ severity: "CRITICAL", type: "SEED_FAILED", message: String(error) });
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

main();
