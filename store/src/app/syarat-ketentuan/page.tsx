import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Syarat & Ketentuan",
  description:
    "Ketentuan pembelian produk digital di SPNB DIGITAL: akun, harga, pembayaran QRIS, pengiriman kredensial, garansi, refund, dan data pribadi.",
  alternates: { canonical: "/syarat-ketentuan" },
};

type Section = {
  id: string;
  title: string;
  paragraphs?: string[];
  bullets?: string[];
};

const SECTIONS: Section[] = [
  {
    id: "umum",
    title: "Ketentuan umum",
    paragraphs: [
      "SPNB DIGITAL adalah toko produk digital yang menjual akun dan lisensi premium (streaming, desain, produktivitas, AI, dan sejenisnya) melalui situs ini.",
      "Dengan membuat pesanan, Anda menyatakan telah membaca dan menyetujui ketentuan di halaman ini beserta ketentuan per produk yang Anda beli.",
      "Produk dijual untuk penggunaan pribadi. Penjualan kembali hanya diizinkan bila dinyatakan tertulis pada halaman produk atau disetujui admin.",
    ],
  },
  {
    id: "akun",
    title: "Akun pengguna",
    paragraphs: [
      "Anda dapat masuk dengan akun Google atau mendaftar dengan email dan kata sandi. Satu akun untuk satu orang, dan data pemesan harus benar karena kredensial dan notifikasi dikirim ke akun tersebut.",
      "Verifikasi email diperlukan sebelum membuat pesanan. Bila belum terverifikasi, tautan verifikasi bisa dikirim ulang dari halaman verifikasi.",
      "Anda bertanggung jawab menjaga kerahasiaan kata sandi akun SPNB DIGITAL. Semua pesanan yang dibuat dari akun Anda dianggap dibuat oleh Anda.",
    ],
  },
  {
    id: "harga",
    title: "Harga",
    paragraphs: [
      "Semua harga dalam Rupiah dan sudah termasuk biaya layanan QRIS 0,7%. Tidak ada biaya tambahan di halaman pembayaran.",
      "Harga mengikuti harga pemasok dan dapat berubah kapan saja. Harga yang berlaku adalah harga saat pesanan dibuat; nilai itu tersimpan pada pesanan Anda dan tidak berubah setelahnya.",
      "Bila terjadi kekeliruan harga yang jelas akibat kesalahan sistem, admin akan menghubungi Anda lewat WhatsApp untuk konfirmasi sebelum pesanan diproses.",
    ],
  },
  {
    id: "pembayaran",
    title: "Pembayaran",
    paragraphs: [
      "Metode pembayaran hanya QRIS, dapat dipindai lewat e-wallet dan m-banking. Satu kode QR untuk seluruh isi pesanan.",
      "Kode QRIS berlaku 15 menit sejak pesanan dibuat. Pesanan yang belum dibayar hingga batas waktu otomatis dibatalkan tanpa biaya, dan Anda dapat membuat pesanan baru.",
      "Status pembayaran hanya ditetapkan setelah penyedia pembayaran mengonfirmasi dana masuk dengan nominal yang persis sama. Bukti transfer atau tangkapan layar tidak menjadi dasar pengiriman produk.",
      "Pembayaran dengan nominal berbeda dicatat sebagai selisih dan ditangani manual oleh admin. Pesanan seperti ini tidak diproses otomatis sampai nominal sesuai atau dana dikembalikan.",
    ],
  },
  {
    id: "pengiriman",
    title: "Pengiriman kredensial",
    paragraphs: [
      "Setelah pembayaran terkonfirmasi, kredensial akun ditampilkan di halaman detail pesanan dan hanya dapat dibuka oleh pemilik pesanan. Kredensial tidak pernah dikirim lewat WhatsApp, email, atau pesan lain.",
      "Produk otomatis umumnya terkirim dalam hitungan menit. Produk manual (stok milik sendiri) diproses admin secara manual; status item tampil sebagai sedang diproses sampai kredensial diisi.",
      "Bila item tidak dapat dipenuhi karena stok pemasok habis atau kendala lain, item masuk antrean penanganan admin. Anda dapat menunggu restock, memilih varian pengganti, atau meminta refund sesuai ketentuan.",
      "Simpan kredensial di tempat aman dan segera ganti kata sandi bila diizinkan. Untuk produk tertentu perubahan kata sandi membatalkan garansi.",
    ],
  },
  {
    id: "garansi",
    title: "Garansi dan klaim",
    paragraphs: [
      "Masa garansi tercantum pada setiap halaman produk dan dihitung sejak pembayaran terverifikasi.",
      "Klaim diajukan dari halaman detail pesanan dengan memilih item yang bermasalah, lalu menjelaskan kendala. Klaim hanya dapat dibuat selama masa garansi berjalan.",
      "Hasil klaim berupa penggantian akun sesuai varian atau refund bila penggantian tidak tersedia. Keputusan beserta alasannya tercatat di sistem dan disampaikan lewat WhatsApp.",
      "Rincian ketentuan dan garansi per produk tersedia di snk.spnbdigital.id.",
    ],
  },
  {
    id: "refund",
    title: "Pembatalan dan refund",
    paragraphs: [
      "Pesanan yang belum dibayar dapat dibatalkan sendiri dari halaman pembayaran, atau otomatis kedaluwarsa setelah 15 menit.",
      "Setelah kredensial terkirim, pembatalan tidak berlaku. Refund diberikan untuk klaim garansi yang disetujui dan untuk item yang tidak dapat dipenuhi karena stok habis.",
      "Refund dikembalikan ke metode pembayaran asal melalui penyedia pembayaran, dan waktu tiba bergantung pada bank atau e-wallet Anda. Admin mengonfirmasi proses refund lewat WhatsApp.",
    ],
  },
  {
    id: "larangan",
    title: "Larangan penggunaan",
    paragraphs: ["Larangan berikut berlaku untuk akun SPNB DIGITAL dan akun produk yang Anda beli:"],
    bullets: [
      "Mengubah email, kata sandi, atau data profil akun produk yang dibeli.",
      "Memakai akun untuk aktivitas yang melanggar hukum atau melanggar ketentuan penyedia layanan.",
      "Menjual ulang atau membagikan akses tanpa izin tertulis dari admin.",
      "Mengakses akun, pesanan, atau data pengguna lain dengan cara apa pun.",
      "Menyalahgunakan sistem, termasuk memalsukan pembayaran, menguji data kartu, atau mengambil data secara otomatis.",
    ],
  },
  {
    id: "data",
    title: "Data pribadi",
    paragraphs: [
      "Kami menyimpan data yang diperlukan untuk memproses pesanan: nama, email, nomor WhatsApp bila Anda mengisinya, dan riwayat pesanan. Nomor WhatsApp hanya dipakai untuk notifikasi pesanan dan garansi.",
      "Kredensial produk disimpan terenkripsi (AES-256-GCM) dan setiap pembukaan kredensial tercatat pada log audit beserta waktu dan pelakunya.",
      "Kami tidak menjual atau membagikan data Anda kepada pihak lain, kecuali kepada penyedia pembayaran dan pemasok produk sejauh diperlukan untuk memenuhi pesanan atau memenuhi kewajiban hukum.",
      "Anda dapat meminta penghapusan data lewat WhatsApp. Data yang wajib disimpan untuk pembukuan dan penyelesaian sengketa tetap kami simpan sesuai kebutuhan.",
    ],
  },
  {
    id: "perubahan",
    title: "Perubahan ketentuan",
    paragraphs: [
      "Ketentuan ini dapat diperbarui sewaktu-waktu. Versi yang berlaku selalu ditampilkan di halaman ini beserta tanggal pembaruannya.",
      "Perubahan tidak berlaku surut untuk pesanan yang sudah dibuat sebelum tanggal pembaruan.",
    ],
  },
  {
    id: "kontak",
    title: "Kontak",
    paragraphs: [
      "Pertanyaan tentang ketentuan ini, pesanan, atau garansi dapat disampaikan lewat WhatsApp 0855-7573-123 atau Telegram @andispnbb.",
    ],
  },
];

const UPDATED = "6 Desember 2026";

export default function SyaratPage() {
  return (
    <div className="mx-auto max-w-[1120px] px-5 py-10 md:px-10 md:py-14">
      <div className="max-w-[720px]">
        <p className="eyebrow">Ketentuan layanan</p>
        <h1 className="mt-3 text-[34px] font-bold tracking-tight md:text-[44px]">Syarat &amp; Ketentuan</h1>
        <p className="mt-3 text-[14.5px] leading-relaxed text-soft">
          Ketentuan pembelian produk digital di SPNB STORE, mencakup akun pengguna, harga, pembayaran,
          pengiriman kredensial, garansi, pengembalian dana, dan perlindungan data pribadi.
        </p>
        <p className="mt-3 text-[12.5px] text-faint">Berlaku sejak {UPDATED}</p>
      </div>

      <div className="mt-9 grid grid-cols-1 gap-8 lg:grid-cols-[248px_minmax(0,1fr)] lg:gap-10">
        <nav aria-label="Daftar isi" className="lg:sticky lg:top-24 lg:self-start">
          <p className="text-[11px] font-bold tracking-[0.14em] text-faint">DAFTAR ISI</p>
          <ol className="mt-2 grid grid-cols-2 gap-x-4 gap-y-0 border-line md:grid-cols-2 lg:mt-3 lg:grid-cols-1 lg:gap-x-0 lg:border-l">
            {SECTIONS.map((s, i) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  className="flex gap-2.5 py-1.5 text-[12.5px] text-muted transition-colors hover:text-fg lg:border-l lg:border-transparent lg:pl-3 lg:text-[13px] lg:hover:border-haze"
                >
                  <span className="tabular-nums text-faint">{String(i + 1).padStart(2, "0")}</span>
                  <span>{s.title}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="space-y-4">
          {SECTIONS.map((s, i) => (
            <section key={s.id} id={s.id} className="glass scroll-mt-24 rounded-3xl p-5 md:p-7">
              <div className="flex items-baseline gap-3">
                <span className="text-[12px] font-bold tabular-nums text-faint">{String(i + 1).padStart(2, "0")}</span>
                <h2 className="text-[17px] font-bold tracking-tight md:text-[19px]">{s.title}</h2>
              </div>
              <div className="mt-3 space-y-3 pl-0 md:pl-8">
                {s.paragraphs?.map((p) => (
                  <p key={p} className="text-[13.5px] leading-relaxed text-soft">
                    {p}
                  </p>
                ))}
                {s.bullets ? (
                  <ul className="space-y-2">
                    {s.bullets.map((b) => (
                      <li key={b} className="flex gap-2.5 text-[13.5px] leading-relaxed text-soft">
                        <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-haze" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </section>
          ))}

          <div className="glass rounded-3xl p-5 md:p-7">
            <p className="text-[13.5px] leading-relaxed text-soft">
              Ketentuan dan garansi khusus tiap produk dibaca di{" "}
              <a href="https://snk.spnbdigital.id/" className="font-semibold text-haze underline underline-offset-2">
                snk.spnbdigital.id
              </a>
              . Ringkasan prosedur garansi ada di{" "}
              <Link href="/garansi" className="font-semibold text-haze underline underline-offset-2">
                halaman garansi
              </Link>
              .
            </p>
          </div>
        </article>
      </div>

      <div className="mt-10 flex flex-wrap items-center gap-3">
        <Link href="/katalog" className="btn-primary inline-flex h-11 items-center px-6 text-sm">
          Lihat katalog
        </Link>
        <a
          href="https://wa.me/628557573123"
          target="_blank"
          rel="noopener noreferrer"
          className="btn-ghost inline-flex h-11 items-center px-6 text-sm"
        >
          Tanya lewat WhatsApp
        </a>
      </div>
    </div>
  );
}
