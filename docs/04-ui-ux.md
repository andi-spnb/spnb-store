# SPNB DIGITAL - Spesifikasi UI/UX v0.1

Draft 0.1 | 5 Desember 2026 | Mengacu pada: Decision Log & PRD v0.2, Analisis Integrasi DOKU QRIS v0.1, Spesifikasi Integrasi Premiumisme v0.1, Arsitektur Sistem v0.1. Penomoran keputusan melanjutkan D-65 dan item belum terverifikasi melanjutkan U-30 dari dokumen sebelumnya. Dokumen ini menjadi dasar wireframe dan Master Prompt; perubahan arah desain wajib dicatat di sini, bukan hanya di kode.

## 1. Kontrak Desain

| Aspek | Keputusan |
| --- | --- |
| Audiens | Pembeli akun dan langganan digital di Indonesia, mayoritas dari ponsel, terbiasa marketplace dan konfirmasi WhatsApp |
| Tugas utama | Pilih produk dan varian, bayar dengan QRIS, ambil kredensial di halaman pesanan |
| Halaman default kategori ini | Katalog berupa grid kartu produk dengan harga dan status stok |
| Lawan yang bisa diprediksi | Landing page promosi yang berisi hero dan testimonial, atau dashboard berisi grafik |
| Pembeda produk ini | Transparansi pemenuhan per item (status real-time, termasuk saat menunggu atau gagal) dan brankas kredensial (tertutup default, dibuka dengan aksi yang tercatat). Toko ini jujur soal stok dan antrean, tidak menyembunyikannya |

Prinsip turunan:

1. **Mobile-first** (kebutuhan non-fungsional PRD). Semua halaman pelanggan dirancang di lebar 390 px lebih dahulu, lalu diperluas.
2. **Bukti, bukan janji.** Tidak ada testimonial, statistik, atau kapabilitas yang direkayasa. Bukti sosial hanya dari transaksi SPNB DIGITAL sendiri (D-20); bila datanya belum ada, bagiannya tidak ditampilkan.
3. **Satu aksi utama per halaman.** Katalog dan detail berakhir pada "Tambah ke Keranjang"; keranjang berakhir pada "Lanjut ke Checkout"; checkout berakhir pada "Buat Pesanan"; halaman bayar berakhir pada QR.
4. **Status yang tidak menyembunyikan masalah.** Item tertunda, stok habis, atau perlu tinjauan ditampilkan dengan bahasa yang bisa dipahami pelanggan dan langkah berikutnya yang jelas.
5. **Satu keluarga visual** dengan halaman link-in-bio dan S&K yang sudah ada: langit aurora biru-cyan, kaca gelap, font Jakarta, ikon garis 1,9 px.

## 2. Keputusan UI/UX Baru

| ID | Keputusan | Status |
| --- | --- | --- |
| D-90 | **Verifikasi email dua kanal dengan kode 6 angka** (8 Des 2026): `/verifikasi-email` menyediakan dua tombol, "Kirim kode via Email" (Resend dari `noreply@spnbdigital.id`) dan "Kirim kode via WhatsApp" (gateway sendiri, ke nomor `phoneE164`). Kode 6 angka berlaku 10 menit, disimpan sebagai hash SHA-256, maksimal 5 percobaan, jeda 60 detik antar permintaan dan maksimal 5 permintaan per 15 menit. Kode yang benar menandai `users.email_verified` dan menulis audit `EMAIL_VERIFIED_CODE`. Tautan verifikasi lama dari email tetap berlaku. Endpoint: `POST /api/verify/send` dan `POST /api/verify/confirm` (wajib masuk). Di luar produksi kode juga dikembalikan ke UI agar bisa diuji tanpa membuka kotak masuk | Final (pemilik, 8 Des 2026) |
| D-89 | **Panel Notifikasi** di `/admin/notifikasi` (8 Des 2026): status gateway WhatsApp (terhubung, menunggu QR, terputus, gateway mati), QR hidup yang diperbarui otomatis tiap 8 detik untuk dipindai langsung dari panel, dan form kirim pesan tes. Semua lewat proxy `GET /api/admin/wa/status|qr` dan `POST /api/admin/wa/test` (khusus STAFF/OWNER; token gateway tetap di server). Bagian Email: daftar 50 email terakhir dari tabel `email_log` beserta alasan kegagalan (mis. domain Resend belum diverifikasi), daftar akun yang belum verifikasi dengan tombol "Kirim ulang verifikasi", dan audit `VERIFICATION_EMAIL_SENT`. Pengiriman email verifikasi/reset memakai Resend; tanpa `RESEND_API_KEY` tautan dicetak ke log | Final (pemilik, 8 Des 2026) |
| D-88 | **Pengiriman otomatis dari stok akun milik pemilik** (8 Des 2026). Produk sendiri kini punya tiga tipe pengiriman di editor katalog: Otomatis (API supplier), Otomatis (stok akun), dan Manual (admin). Pada tipe "stok akun", admin mengunggah akun sekali per varian (satu baris satu akun, maks 200 per unggahan, terenkripsi di `stock_credentials`); saat pesanan dibayar sistem mengirim akun tersedia secara otomatis, tanpa campur tangan admin. Stok varian mengikuti jumlah akun tersedia (tombol Sinkronkan bila bergeser). Stok kurang: item kembali ke `MANUAL_PENDING` dengan catatan jumlah, tanpa mengirim sebagian. Saldo supplier hanya dipakai untuk item supplier, sehingga toko tetap bisa menjual stok sendiri saat saldo supplier nol | Final (pemilik, 8 Des 2026) |
| D-87 | **Riwayat pembelian per pelanggan** di `/admin/pengguna/[id]` (8 Des 2026): kartu identitas + statistik (pesanan, lunas, total belanja, belum selesai), daftar seluruh pesanan dengan status order, status per item, jumlah akun terkirim, dan garansi, lalu tabel "Akun yang sudah dikirim" (produk, varian, waktu kirim, garansi s.d., jumlah akun, berapa kali dibuka). Kredensial tetap terenkripsi dan hanya terbuka lewat halaman pesanan (D-70). Daftar `/admin/pengguna` menautkan nama dan jumlah pesanan ke halaman ini | Final (pemilik, 8 Des 2026) |
| D-86 | **Media produk tayang** (8 Des 2026, melengkapi D-61): OWNER/STAFF mengunggah gambar produk (JPEG/PNG/WebP, maks 3 MB, validasi magic byte) di editor katalog. Berkas disimpan di `store/media/products/` (di luar `public`, ikut backup volume) dan disajikan lewat `GET /api/media/[...path]` dengan `Cache-Control: public, max-age=31536000, immutable` karena URL acak. Kartu katalog, beranda, dan detail produk memakai gambar; tile huruf tetap jadi cadangan. Hapus menghapus berkas dan barisnya; semua aksi teraudit (`MEDIA_UPLOADED`, `MEDIA_DELETED`) | Final (pemilik, 8 Des 2026) |
| D-85 | **Konten produk bersumber dari SNK.** Deskripsi, panduan aktivasi, ketentuan, dan garansi tiap produk diisi dari `src/data/products.json` (sumber halaman `snk.spnbdigital.id`), bukan ditulis ulang. Skrip `store/scripts/activate-from-snk.ts` memetakan slug toko ke id SNK (`email-fresh`→`gmail-fresh`, `dana-fresh`→`dana`, `meitu-vip`→`meitu`, `youtube-premium`→`youtube`), membersihkan nama supplier dari teks, mengisi empat kolom konten, memetakan kategori SNK ke kategori toko, memublikasikan produk beserta varian DRAFT-nya, dan melewati produk `BLOCKED` (D-35). Jalankan tanpa `--apply` untuk melihat rencana. Produk tanpa entri SNK (mis. Adobe Express) dibiarkan DRAFT | Final (pemilik, 7 Des 2026) |
| D-84 | **Sesi tidak boleh hilang karena batas laju** (perbaikan bug 7 Des 2026): `GET /api/auth/get-session` dikecualikan dari batas ketat, klien memakai satu `SessionProvider` (cache 60 detik, coba ulang, tidak pernah menurunkan pengguna masuk menjadi tamu), dan sumber keranjang ditentukan jawaban `GET /api/cart` (200 server, 401 tamu), bukan pembacaan sesi. Checkout menampilkan "Sedang memeriksa sesi akun Anda…" saat status belum pasti, bukan CTA login. Detail di `docs/decisions/auth.md` | Final (pemilik, 7 Des 2026) |
| D-83 | **SEO teknis** (D-83): metadata dinamis dari `app_settings` (`generateMetadata` di layout dan tiap halaman), kanonik absolut per halaman, `robots` menutup halaman privat dan hasil filter, `sitemap.ts` (rute statis + produk terbit + artikel terbit, `revalidate` 3600), `robots.ts`, gambar bagikan `/assets/og.png` 1200x630, dan JSON-LD lewat `src/lib/seo.ts` (`Store` + `LocalBusiness` Makassar, `WebSite` + `SearchAction`, `BreadcrumbList` per halaman, `Product` dengan `AggregateOffer` dan `shippingDetails` digital, `BlogPosting`, `FAQPage`). Halaman lokal `/makassar` menargetkan kata kunci "akun premium murah makassar" untuk mahasiswa. Halaman dengan hasil filter, paginasi, pencarian, dan seluruh halaman privat memakai `noindex, follow` | Final (pemilik, 7 Des 2026) |
| D-82 | **Konten & SEO dikelola admin** di `/admin/konten`: identitas toko (nama, tagline, deskripsi mesin pencari, kata kunci, gambar bagikan, kota, provinsi, WhatsApp, jam layanan) dan CRUD FAQ (pertanyaan 8-160, jawaban 20-1200, urutan, tayang/sembunyi, hapus) untuk tabel `faqs` dan `app_settings`. Identitas hanya bisa diubah OWNER; FAQ oleh STAFF maupun OWNER. Semua aksi menulis audit (`SETTING_UPDATED`, `FAQ_CREATED`, `FAQ_UPDATED`, `FAQ_STATUS`, `FAQ_DELETED`) dan me-revalidate beranda, `/faq`, `/makassar`, serta seluruh layout | Final (pemilik, 7 Des 2026) |
| D-81 | **Navigasi admin** dibagi tiga grup (Panel Admin, Transaksi, Sistem) dan dipakai identik di desktop dan ponsel. Desktop: kolom sticky 220 px. Di bawah 1024 px: satu tombol "Menu panel admin" berbasis `<details>` berisi semua tautan dalam grid dan tetap bisa dipakai tanpa JavaScript tambahan. Panel konten memakai `flex-col` di bawah `lg` sehingga tidak lagi berbagi baris dengan navigasi | Final (pemilik, 7 Des 2026) |
| D-66 | Sitemap dan rute toko mengikuti bagian 4, di domain `store.spnbdigital.id` (D-06). Penempatan domain lainnya diputuskan pemilik 5 Desember 2026: link-in-bio tetap di `spnbdigital.id` (root) dan S&K di `snk.spnbdigital.id`; keduanya tetap di aplikasi Vite yang sekarang dan bukan bagian dari aplikasi toko | Final (pemilik) |
| D-67 | Seluruh UI pelanggan berbahasa Indonesia. Uang ditampilkan `Rp1.000` (integer, tanpa desimal, pemisah titik). Waktu ditampilkan WIB (D-32) dengan label zona di halaman pesanan | Rancangan |
| D-68 | White-label: nama, deskripsi, dan tautan supplier tidak pernah tampil ke pelanggan (D-21 diperkuat di level UI). Sebutan internal di admin tetap boleh | Rancangan |
| D-69 | Satu tema gelap (identitas aurora) untuk pelanggan dan admin di MVP. Light mode menyusul bila dibutuhkan; token warna disusun agar mudah ditambah | Rancangan |
| D-70 | Kredensial default tertutup. Membuka memakai tombol "Tampilkan" (tercatat di audit, FR-ORD-02), menyalin per baris, teks mentah monospace tanpa di-parse (D-15), halaman memakai `Cache-Control: no-store` (FR-ORD-03) | Rancangan |
| D-71 | Halaman bayar `/pesan/[orderNo]` memantau status dengan polling internal tiap 5 detik (FR-PAY-05), tombol "Perbarui status" manual, dan tanpa pengalihan ke situs lain | Rancangan |
| D-72 | Navigasi pelanggan: header di desktop; bottom navigation 4 item di ponsel (Beranda, Katalog, Keranjang, Pesanan) dengan badge jumlah item keranjang | Rancangan |
| D-73 | Motion memakai pola yang sudah ada: reveal fade-up 0,6 s `cubic-bezier(0.16, 1, 0.3, 1)`, jeda 80 ms antar item, maksimum 320 ms; semua dimatikan pada `prefers-reduced-motion` | Rancangan |
| D-80 | **Artikel/berita toko** di `/artikel` (daftar + filter topik + paginasi) dan `/artikel/[slug]` (detail). Data di tabel `articles` (status DRAFT/PUBLISHED/ARCHIVED, `published_at`, topik, sampul opsional, penulis opsional); hanya `PUBLISHED` dengan `published_at` lampau yang tayang. Isi memakai penanda ringan (`##`, `-`, `1.`, `>`, `**tebal**`, `[tautan](/path)`) dan dirender `src/lib/article-format.tsx` tanpa HTML mentah. Admin CRUD di `/admin/artikel`; draf tidak pernah tayang. Beranda menampilkan tiga artikel terbaru, navigasi dan footer menautkan `/artikel` | Final (pemilik, 7 Des 2026) |
| D-79 | **Tahanan stok** (lihat `docs/decisions/stock.md`): checkout mengunci baris varian (`SELECT ... FOR UPDATE`) dan menahan stok sampai batas waktu bayar, sehingga dua pembeli tidak bisa membayar unit terakhir. Stok tersedia = stok mentah - tahanan `ACTIVE`; angka ini yang tampil di katalog, halaman produk, dan keranjang. Batal/kedaluwarsa melepas tahanan, pembayaran mengurangi stok mentah, refund mengembalikannya | Final (pemilik, 7 Des 2026) |
| D-78 | **Masuk dengan Google** tersedia di `/masuk` dan `/daftar` bila `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` diisi. Tombol tampil di atas form email dengan pemisah "ATAU" dan mengikuti centang persetujuan yang sama (D-76). Akun Google ditautkan ke akun email yang sudah ada pada email yang sama (`trustedProviders: ["google"]`, `allowDifferentEmails: false`), `prompt=select_account`. Kesalahan OAuth (`access_denied`, `account_not_linked`, `state_mismatch`, dst.) ditampilkan sebagai pesan Indonesia di halaman asal lewat `errorCallbackURL` | Final (pemilik, 7 Des 2026) |
| D-77 | **Banner beranda** dikelola admin: tabel `banners` (judul, subjudul, label kecil, gambar latar, label dan tautan CTA, urutan, status ACTIVE/INACTIVE, jadwal mulai/selesai). Beranda menampilkannya sebagai carousel scroll-snap: titik navigasi, geser di ponsel, panah keyboard, autoplay 7 detik yang berhenti saat kursor/fokus masuk, setelah interaksi, dan saat `prefers-reduced-motion`. Tanpa gambar, latar memakai gradasi brand. Banner baru dibuat sebagai draf | Final (pemilik, 6 Des 2026) |
| D-76 | Centang persetujuan **wajib** di `/masuk` dan `/daftar` (D-76): kotak centang 18 px, label satu alur teks "Saya menyetujui Syarat & Ketentuan dan Kebijakan Privasi SPNB DIGITAL", tautan ke `/syarat-ketentuan` dan `/syarat-ketentuan#data`. Bila belum dicentang, kirim ditahan, pesan `role="alert"` muncul, fokus pindah ke kotak centang, dan `aria-invalid="true"`; tombol Google juga ditahan dengan aturan yang sama | Final (pemilik, 6 Des 2026) |
| D-75 | Halaman **Syarat & Ketentuan toko** ditambahkan di `/syarat-ketentuan` (ketentuan transaksi: akun, harga, pembayaran, pengiriman kredensial, garansi, refund, data pribadi). `snk.spnbdigital.id` tetap menjadi sumber ketentuan dan garansi **per produk**, ditautkan dari halaman ini dan dari halaman garansi | Final (pemilik, 6 Des 2026) |
| D-74 | Skala radius tunggal: 12 (chip, input kecil), 16 (input dan tombol besar), 24 (kartu), 28 (panel besar), 999 (pill). Skala spasi 4/8/12/16/20/24/32/40/56. Satu aksen (cyan ke biru brand) plus warna status semantik | Rancangan |

## 3. Design System

### 3.1 Warna

Token diambil dari identitas yang sudah dipakai halaman link-in-bio dan S&K (`src/index.css`) supaya satu sumber kebenaran.

| Token | Nilai | Pemakaian |
| --- | --- | --- |
| `--color-haze` | `#93d3f7` | Dasar langit aurora, aksen informasi |
| `--color-brand-cyan` | `#00b6dd` | Ujung terang aksen utama, fokus, tautan |
| `--color-brand-blue` | `#0071bc` | Ujung gelap aksen utama |
| `--color-ink-deep` | `#08212f` | Teks di atas permukaan terang |
| `--color-void` | `#050505` | Latar bawah halaman |
| `--surface-card` | `rgba(8, 8, 8, 0.48)` | Kartu kaca |
| `--surface-raised` | `rgba(8, 8, 8, 0.66)` | Panel penting (QR, kredensial, modal) |
| `--surface-line` | `rgba(255, 255, 255, 0.11)` | Garis dan border kartu |
| `--text-hi` | `#ffffff` | Judul dan nilai penting |
| `--text-mid` | `rgba(255, 255, 255, 0.72)` | Teks isi |
| `--text-low` | `rgba(255, 255, 255, 0.5)` | Label, meta |
| `--color-ok` | `#34d399` | Status berhasil, stok tersedia |
| `--color-warn` | `#fbbf24` | Menunggu, terbatas, perlu tinjau |
| `--color-danger` | `#f87171` | Gagal, habis, destruktif |
| `--color-info` | `#93d3f7` | Informasi netral |

Aturan: hanya aksen brand untuk CTA dan fokus. Warna status hanya untuk badge, titik status, dan pesan; tidak dipakai sebagai dekorasi. Gradien hanya dari identitas logo (aurora, cakram, tombol utama putih) dan tidak dipakai di tempat lain.

### 3.2 Tipografi

- Keluarga: **Jakarta** (woff2 lokal, sudah ada di `public/assets/jakarta.woff2`), fallback `system-ui, sans-serif`.
- Angka dan ID (nomor pesanan, kredensial, ID transaksi): `ui-monospace, monospace`.
- Skala: 12, 13, 14 (dasar isi), 15, 16, 18, 22, 28, 36, 44. Judul halaman 28-36 di ponsel, 36-44 di desktop. Label meta 12-13 dengan huruf kapital dan spasi huruf 0.16em (pola yang sudah dipakai S&K).
- Bobot: 500 isi, 600 tombol dan label, 700 judul.

### 3.3 Permukaan dan elevasi

- Kartu kaca: `--surface-card`, border `--surface-line`, highlight inset `rgba(255, 255, 255, 0.14)`, bayangan `0 20px 44px -26px rgba(0, 0, 0, 0.62)`, blur 12-16 px.
- Panel raised untuk QR, kredensial, dan modal: `--surface-raised` dengan blur 16 px.
- Input: latar `rgba(8, 8, 8, 0.45)`, border `rgba(255, 255, 255, 0.13)`, radius 16, fokus cincin 3 px putih dengan offset 3 px (pola yang sudah dipakai S&K).

### 3.4 Komponen inti

| Komponen | Variansi dan aturan |
| --- | --- |
| `Button` | Primary (putih, teks `--color-ink-deep`, untuk aksi utama), secondary (kaca, border `--surface-line`), ghost (teks saja), danger (merah, untuk batal/refund). Ukuran 40/48 px, radius 999, ikon 17 px, label tanpa emoji |
| `Badge` | Tinted latar + titik + teks. Pemetaan status di bagian 7. Maksimal 2 badge per baris |
| `ProductCard` | Tile gambar 1:1, nama tampilan, label durasi ringkas, "mulai Rp…", badge stok. Seluruh kartu satu tautan |
| `VariantPicker` | Chip radio berkelompok (durasi, jumlah akun). Chip habis: redup + label "Habis", tidak bisa diklik. Varian tanpa stok atau `ORPHANED` tidak dirender |
| `QuantityStepper` | Tombol minus/plus + angka, batas `max_qty_per_order` dan stok, validasi di server |
| `PriceDisplay` | `Rp` + angka monospace-ish (tabular), harga coret opsional dengan persentase hemat |
| `SearchBar` | Ikon kaca pembesar, placeholder "Cari produk", submit ke `/katalog?q=` |
| `FilterChips` | Kategori dan urutan; state aktif aksen; tombol reset saat hasil kosong |
| `CartLine` | Tile kecil, nama, varian, stepper, subtotal, tombol hapus (dengan konfirmasi ringan) |
| `QRPanel` | Panel raised: gambar QR (min 240 px), nominal besar, countdown menit:detik, status, instruksi 3 langkah, tombol "Perbarui status" dan "Batalkan pesanan" |
| `StatusTimeline` | Daftar `order_events` terbaru (maks 5) dengan waktu WIB |
| `ItemStatusCard` | Kartu per item pesanan: produk, varian, qty, harga, badge status, kredensial bila ada, tombol klaim bila dalam garansi |
| `CredentialReveal` | Baris monospace `email|password` dengan tombol mata (Tampilkan) dan Salin per baris; saat tertutup menampilkan "••••••••" |
| `EmptyState` | Ilustrasi tile + satu kalimat + satu CTA (mis. "Lihat katalog") |
| `Skeleton` | Versi abu-abu dari kartu yang sebenarnya, bukan spinner untuk daftar |
| `Toast` | Kanan bawah, otomatis hilang 4 detik, untuk salin, keranjang, dan error ringan |
| `FormField` | Label selalu terlihat (bukan placeholder-only), error inline + ring merah, teks bantuan opsional |
| `ConfirmSheet` | Bottom sheet di ponsel, modal di desktop, untuk aksi destruktif (batalkan pesanan, hapus item) |
| `AlertBanner` | Pita di atas konten untuk kondisi global: katalog basi, checkout ditutup, maintenance |
| `AdminTable` | Header sticky, kolom bisa disortir, filter, aksi massal, paginasi; baris bisa diklik ke detail |
| `StatCard` | Angka besar + label + delta, untuk dashboard admin |

### 3.5 Ikon

Ikon garis 1,9 px (pola `Glyphs.tsx` yang sudah ada): WhatsApp, Telegram, keranjang, cari, perisai, panah, mata, salin, jam, centang, peringatan. Ikon baru mengikuti grid 24 px yang sama. Tidak ada emoji di UI chrome.

### 3.6 Motion

Reveal fade-up 18 px saat masuk viewport, sekali saja (pola halaman S&K). Transisi halaman Next.js tidak dipaksakan. Semua motion di bawah `prefers-reduced-motion: no-preference`; dengan reduce, konten tampil final (pola yang sudah diimplementasi di S&K).

## 4. Sitemap dan Navigasi

### 4.1 Rute pelanggan

| Rute | Halaman | Catatan |
| --- | --- | --- |
| `/` | Beranda toko | Di `store.spnbdigital.id` (D-66) |
| `/katalog` | Katalog | Menerima `?q=`, `?kategori=`, `?urut=`, `?hal=` |
| `/p/[slug]` | Detail produk | Slug dari admin (D-08) |
| `/keranjang` | Keranjang | Wajib login untuk melanjutkan (aktor PRD) |
| `/checkout` | Ringkasan + buat pesanan | Validasi ulang server (FR-PAY-01) |
| `/pesan/[orderNo]` | Halaman bayar QRIS | Polling (D-71), hanya pemilik pesanan |
| `/pesanan` | Daftar pesanan | Filter status, cari `order_no` |
| `/pesanan/[orderNo]` | Detail pesanan | Kredensial, panduan, garansi, klaim |
| `/masuk`, `/daftar` | Autentikasi | Google OAuth dan email + password (D-03) |
| `/verifikasi-email`, `/lupa-password`, `/reset-password` | Alur email | FR-AUTH-02, FR-AUTH-03 |
| `/akun` | Profil | Nama, WhatsApp +62, opt-in notifikasi (FR-AUTH-06) |
| `/garansi`, `/faq`, `/syarat-ketentuan`, `/kontak` | Statis | Konten admin/statis. Ketentuan transaksi ada di `/syarat-ketentuan` (D-75); ketentuan dan garansi per produk tetap di `snk.spnbdigital.id` |

### 4.2 Rute admin

Semua di bawah `/admin`, wajib login STAFF/OWNER, 2FA TOTP (D-31).

| Rute | Halaman |
| --- | --- |
| `/admin` | Dashboard |
| `/admin/katalog` | Matriks visibilitas produk (FR-ADM-10) |
| `/admin/banner` | Daftar banner beranda: status tayang, urutan, jadwal, edit, hapus (D-77) |
| `/admin/artikel` | Artikel toko: daftar dengan status (draf/tayang/arsip), pratinjau, tayangkan/turunkan, hapus (D-80) |
| `/admin/konten` | Identitas toko dan SEO (owner) serta CRUD FAQ dengan urutan dan status (D-82). Setiap baris FAQ dibuka sebagai `<details>` berisi form edit plus aksi sembunyikan/hapus |
| `/admin/artikel/baru`, `/admin/artikel/[id]` | Formulir artikel: judul, slug otomatis, topik, ringkasan, isi bertanda, sampul, tanggal tayang |
| `/admin/banner/baru`, `/admin/banner/[id]` | Form banner dengan pratinjau langsung |
| `/admin/katalog/[id]` | Editor produk, varian, media, pemetaan supplier |
| `/admin/harga` | Parameter harga, markup per kategori, daftar `BELOW_MARGIN` |
| `/admin/pesanan`, `/admin/pesanan/[id]` | Pesanan dan detail |
| `/admin/antrean` | Antrean review: `NEEDS_REVIEW`, `OUT_OF_STOCK`, `MANUAL_PENDING`, pembayaran `MISMATCH` |
| `/admin/klaim` | Klaim garansi dan refund |
| `/admin/supplier` | Saldo, saldo dicadangkan, top-up, kesehatan API, contract test |
| `/admin/pengaturan` | Parameter sistem (`app_settings`) |
| `/admin/pengguna` | Pengguna admin dan peran |
| `/admin/audit` | Audit log (read-only) |
| `/admin/laporan` | Penjualan, laba dari snapshot, pesanan bermasalah |

### 4.3 Navigasi

- Desktop: header kaca sticky dengan logo, pencarian, tautan katalog, ikon keranjang dengan badge, menu akun. Footer: S&K, garansi, FAQ, kontak, kebijakan privasi.
- Ponsel (D-72): header ringkas (logo, cari, keranjang) + bottom nav 4 item dengan indikator aktif; bottom nav menghilang saat keyboard papan ketik terbuka di kolom cari.
- Admin: sidebar tetap di ≥1280 px, collapsible di 1024-1279 px; admin di ponsel hanya untuk dashboard dan antrean darurat (read-only) di MVP.

## 5. Halaman Pelanggan

### 5.1 Beranda `/`

- **Tujuan**: membuktikan toko ini jual akun digital premium dengan harga jelas, dan membawa pembeli ke katalog dalam satu ketukan.
- **Blok**: hero ringkas (judul, satu kalimat nilai, `SearchBar` besar), chip kategori populer, produk unggulan (grid `ProductCard`, maks 8), tiga keunggulan (garansi, terkirim ke halaman pesanan, bayar QRIS), cara beli 3 langkah, footer.
- **Aturan**: tanpa carousel, tanpa slider, tanpa testimonial rekaan (D-20). Bagian "produk unggulan" hanya tampil bila ada produk `PUBLISHED`.
- **State**: loading (skeleton hero + 4 kartu), error (EmptyState dengan tombol coba lagi), katalog kosong (hero + pesan "katalog sedang disiapkan").

### 5.2 Katalog `/katalog`

- **Tujuan**: membandingkan produk dan varian dengan cepat.
- **Blok**: `SearchBar` (mengisi `?q=`), `FilterChips` kategori, pilih urutan (Terlaris SPNB, Harga terendah, Harga tertinggi, Terbaru), grid `ProductCard`, tombol "Muat lebih" (paginasi offset), jumlah hasil.
- **Kartu**: tile 1:1, nama tampilan admin, rentang durasi varian termurah-tertermahal, "mulai Rp…" dari varian termurah yang masih bisa dibeli, badge stok (Tersedia/Terbatas/Habis, ambang dari admin, FR-CAT-03).
- **Aturan**: produk `DRAFT`, `HIDDEN`, `BLOCKED`, `ORPHANED` tidak muncul. Varian `ORPHANED` atau stok 0 tidak ikut menghitung "mulai dari". Kartu produk yang seluruh variannya habis tetap tampil dengan badge "Habis" dan tidak bisa ditambah (FR-CAT-04).
- **State**: loading (skeleton grid), kosong (EmptyState + reset filter), error, banner katalog basi (sinkronisasi terakhir > batas): "Stok sedang diperbarui, checkout sementara ditutup" (arsitektur §5.5 butir 4).

### 5.3 Detail produk `/p/[slug]`

- **Tujuan**: memilih varian dan jumlah, memahami apa yang didapat, lalu menambah ke keranjang.
- **Blok**: tile besar, nama tampilan, kategori, ringkasan admin, `VariantPicker`, `QuantityStepper`, `PriceDisplay` dinamis mengikuti varian, tombol "Tambah ke Keranjang" (primary) dan "Beli Sekarang" (secondary, tambah lalu ke `/checkout`), panduan penggunaan (collapsible), ringkasan garansi (teks + jumlah hari; boleh "Tanpa garansi", D-37), produk sejenis (maks 4).
- **Blok konten SNK (D-85)**: di bawah panel beli ada dua kolom. Kiri: deskripsi produk dari SNK (`## Keunggulan`, `## Detail produk`, `## Ketentuan penggunaan`) dan "Cara aktivasi" berisi langkah bernomor, anchor `#panduan`. Kanan: "Garansi dan klaim" dari SNK plus tautan "Kebijakan garansi toko" (`/garansi`) dan "Syarat & ketentuan per produk" (`https://snk.spnbdigital.id`). Kartu "Panduan penggunaan" di panel beli menampilkan tiga langkah pertama dari panduan produk bila ada.
- **Aturan**: varian dikelompokkan dari `duration_label` dan `display_name` admin, bukan nama supplier (D-13, D-68). Harga yang tampil adalah `product_variants.sell_price`; bila `price_check = BELOW_MARGIN` item disembunyikan dari checkout (D-19) dan tombol pembelian diganti "Sementara tidak tersedia".
- **State**: loading, tidak ditemukan (404 dengan CTA katalog), varian habis semua (tombol nonaktif + badge Habis), error tambah keranjang (toast + opsi ulang). Bila deskripsi, panduan, dan garansi sama-sama kosong, blok konten SNK tidak dirender sama sekali (bukan kotak kosong).

### 5.4 Keranjang `/keranjang`

- **Blok**: daftar `CartLine`, ringkasan (subtotal, catatan bahwa QRIS 0,7% sudah masuk harga, tanpa baris biaya terpisah, D-25), tombol "Lanjut ke Checkout", batas 10 baris (FR-CART-01) dengan pesan saat penuh.
- **Aturan**: harga di keranjang hanya tampilan (`unit_price_snapshot`), checkout menghitung ulang (FR-CART-03). Item yang harga, stok, atau statusnya berubah ditandai dengan peringatan dan wajib dicentang pelanggan sebelum lanjut (FR-CART-04).
- **State**: kosong (EmptyState + "Lihat katalog"), item berubah (banner kuning di atas item terkait), error validasi.

### 5.5 Checkout `/checkout`

- **Blok**: ringkasan item (final, dari server), total, tombol "Buat Pesanan & Bayar".
- **Aturan**: halaman ini memicu validasi ulang server: harga, stok live, margin, dan saldo tersedia supplier (FR-PAY-01). Bila gagal, tampil pesan netral "Stok sedang tidak dapat diproses, silakan coba lagi nanti" untuk kasus saldo (FR-PAY-02) atau pesan spesifik untuk item yang berubah, dengan tautan kembali ke keranjang.
- **State**: memproses (tombol loading, cegah dobel klik), gagal validasi (daftar masalah per item), sukses (redirect ke `/pesan/[orderNo]`).

### 5.6 Halaman bayar `/pesan/[orderNo]`

- **Tujuan**: satu layar yang membuat pelanggan yakin pembayarannya sampai.
- **Blok**: `QRPanel` (QR, nominal besar, countdown dari `validityPeriod`, D-40), instruksi "buka aplikasi e-wallet atau m-banking, scan, periksa nominal, bayar", area status, tombol "Perbarui status" dan "Batalkan pesanan" (ConfirmSheet), tautan ke detail pesanan.
- **Aturan**: hanya pemilik pesanan (IDOR guard, FR-ORD-03). Polling internal tiap 5 detik (D-71); hasil query yang mengonfirmasi status dan nominal yang sama satu-satunya sumber `PAID` (FR-PAY-06, D-41). Setelah `PAID`, QR diganti status "Pembayaran diterima" dan tombol ke halaman pesanan. Kedaluwarsa: status "Menunggu pembayaran lewat", QR diganti, CTA "Buat pesanan baru". Nominal tidak cocok: status "Pembayaran perlu diperiksa" dan masuk antrean admin (FR-PAY-08), tanpa pemenuhan otomatis.
- **State**: loading QR, menunggu (countdown jalan), memproses (spinner kecil di status), berhasil, kedaluwarsa, gagal, dibatalkan. Akses tanpa pesan 403.

### 5.7 Pesanan `/pesanan` dan `/pesanan/[orderNo]`

- **Daftar**: baris `order_no` monospace, tanggal WIB, total, badge status order, filter status, pencarian nomor, paginasi (FR-ORD-01).
- **Detail**: ringkasan pesanan, `StatusTimeline`, daftar `ItemStatusCard` (satu per item, status per item, D-24), ringkasan pembayaran (metode QRIS, waktu, referensi), catatan admin bila ada.
- **Kredensial** (item `DELIVERED`): `CredentialReveal` default tertutup, tombol "Tampilkan" tercatat di audit (FR-ORD-02), tombol salin per baris, panduan penggunaan dan ringkasan garansi di sampingnya (FR-ORD-04).
- **Klaim**: tombol "Ajukan klaim garansi" hanya pada item dalam masa garansi; form alasan + lampiran opsional (FR-WAR-02); setelah terkirim, badge `OPEN` dan riwayat klaim tampil.
- **Refund**: status `REFUND_PENDING`, `REFUNDED`, `REFUND_REJECTED` tampil dengan nominal dan metode (FR-WAR-04).
- **State**: kosong (EmptyState + CTA katalog), tidak ditemukan/403, item tertunda (pesan "pesanan Anda sedang diproses, halaman ini diperbarui otomatis" dengan polling ringan).

### 5.8 Autentikasi dan akun

- `/makassar`: halaman lokal untuk pencarian "akun premium murah makassar". Urutan: remah roti, label lokal, judul, ringkasan, dua CTA (katalog dan WhatsApp), empat alasan (harga apa adanya, garansi, kredensial terenkripsi, dukungan jam WITA), empat produk termurah, tiga langkah beli, empat FAQ pertama, dan CTA penutup (D-83).
- `/artikel`: satu kartu unggulan selebar kontainer lalu grid kartu; chip topik dengan jumlah artikel; paginasi 9 per halaman; keadaan kosong membedakan "belum ada artikel" dan "topik tanpa artikel" (D-80).
- `/artikel/[slug]`: remah roti, topik, judul, ringkasan, tanggal dan waktu baca, isi dalam kartu, panel samping "Butuh akun premium?" menempel saat digulir, bagian "Artikel lain", JSON-LD `BlogPosting`. Sampul hanya dirender bila ada gambarnya.
- `/masuk`: Google (primary secondary-style) atau email + password; centang persetujuan wajib (D-76); kesalahan OAuth ditampilkan inline (D-78); tautan lupa password; error inline; penguncian sementara ditampilkan jelas (FR-AUTH-04).
- `/daftar`: nama, email, password, centang persetujuan wajib (D-76); setelah daftar diarahkan ke `/verifikasi-email`.
- `/verifikasi-email`: dua tombol kirim kode (email dan WhatsApp), input 6 angka `inputMode=numeric` dengan `autocomplete=one-time-code`, hitungan jeda 60 detik, pesan berhasil/gagal inline, dan status tautan lama (menunggu, berhasil, kedaluwarsa). Wajib masuk; tanpa sesi diarahkan ke `/masuk?next=/verifikasi-email` (D-90).
- `/lupa-password` dan `/reset-password`: email, lalu form kata sandi baru dengan aturan tampil.
- `/akun`: nama, email (read-only), WhatsApp format +62 (validasi), opt-in notifikasi WhatsApp (FR-AUTH-06), tombol keluar.
- Semua form: label terlihat, error di bawah kolom, tombol dengan status loading.

### 5.9 Halaman statis

`/garansi` (kebijakan garansi, sumber admin), `/faq` (accordion dari tabel `faqs`, hanya status `ACTIVE`, urut `sort`; memuat `FAQPage` + `BreadcrumbList` dan keadaan kosong "Belum ada pertanyaan yang tayang."), `/syarat-ketentuan` (11 bagian ketentuan transaksi dengan daftar isi ber-anchor), `/kontak` (WhatsApp dan Telegram dari `links` yang sudah ada). Ketentuan dan garansi **per produk** tetap di `snk.spnbdigital.id` (D-75). Semua halaman statis memakai layout pelanggan yang sama.

## 6. Halaman Admin

Prinsip admin: desktop-first (D-69 rancangan dibagi: pelanggan mobile-first, admin desktop-first), padat data, aksi destruktif selalu konfirmasi, semua aksi tercatat audit. Tabel memakai `AdminTable`.

### 6.1 Dashboard `/admin`

`StatCard`: pesanan hari ini, perlu tinjauan (jumlah item `NEEDS_REVIEW` + `OUT_OF_STOCK` + `MANUAL_PENDING` + pembayaran `MISMATCH`), saldo tersedia supplier, sinkronisasi terakhir (waktu + status). Daftar `AlertBanner` aktif. Grafik penjualan 14 hari (sederhana, tanpa library berat).

### 6.2 Visibilitas produk `/admin/katalog` (FR-ADM-10)

Matriks produk × varian: kolom status, stok cache, modal, harga jual, hasil checklist publikasi (D-36). Filter status/kategori/pencarian. Aksi massal publikasikan/sembunyikan. Tombol "Pratinjau pelanggan" per produk. Produk `BLOCKED` hanya bisa dibuka Owner dengan alasan tertulis (D-35).

### 6.3 Editor produk `/admin/katalog/[id]`

Form identitas (title, slug, kategori, summary, description, usage_guide, warranty_text, warranty_days, delivery_type dengan tiga pilihan: API supplier, stok akun, manual, D-88), panel media (unggah JPEG/PNG/WebP maks 3 MB, teks alt opsional, grid gambar dengan label Utama/#n, ukuran, tombol Hapus, D-86), daftar varian dengan name_raw supplier (read-only), status sinkronisasi, display_name, duration_label, markup override, max_qty_per_order, status, dan panel "Stok akun (kirim otomatis)" per varian untuk produk tanpa tautan supplier: jumlah tersedia/terkirim, form tempel akun (satu baris satu akun), daftar akun tersamar dengan tombol Hapus, dan tombol Sinkronkan. Checklist publikasi tampil sebagai daftar centang hidup.

### 6.4 Harga `/admin/harga`

Parameter global (`fee_rate`, `margin_min`, `rounding_step`), markup per kategori (mode persen/nominal + nilai), override per varian, daftar item `BELOW_MARGIN` dengan alasan dan akses cepat ke perbaikan (D-19).

### 6.5 Pesanan dan antrean

`/admin/pesanan`: tabel dengan filter status dan tanggal, cari `order_no` atau email. Detail admin memuat semua status per item, `supply_attempt` (waktu, saldo sebelum, http status), dan aksi: tandai `DELIVERED` untuk `MANUAL_PENDING`, pilih tunggu/ganti/refund untuk `OUT_OF_STOCK`, putuskan untuk `NEEDS_REVIEW`. `/admin/antrean` menggabungkan empat antrian (`NEEDS_REVIEW`, `OUT_OF_STOCK`, `MANUAL_PENDING`, `MISMATCH`) dengan tab dan hitungan.

### 6.6 Klaim dan refund `/admin/klaim`

Daftar klaim dengan status, detail klaim (alasan, lampiran), aksi keputusan: setujui penggantian (order baru ke supplier atau penugasan manual), tolak, atau refund dengan nominal (parsial per item didukung, FR-WAR-05). Semua keputusan wajib alasan dan tercatat (FR-WAR-03).

### 6.7 Supplier `/admin/supplier`

Kartu saldo: terakhir, dicadangkan (order berjalan), tersedia; riwayat snapshot; tombol top-up (nominal, minimal Rp1.000, QR 900 detik, pantau lewat selisih saldo, D-29); kesehatan API (latensi, 429 terakhir, skema terakhir valid); hasil contract test harian (T-01, T-02); riwayat `sync_runs`.

### 6.8 Pengaturan, pengguna, audit, laporan

`/admin/pengaturan`: seluruh `app_settings` dengan validasi dan konfirmasi. `/admin/pengguna`: kelola STAFF/OWNER, paksa 2FA. `/admin/audit`: tabel read-only dengan filter aktor, aksi, entitas, tanggal. `/admin/laporan`: penjualan, laba dari `modal_snapshot` + `fee_estimate`, pesanan bermasalah, ekspor CSV.

### 6.9 Konten dan SEO `/admin/konten` (D-82)

Dua panel. Panel identitas: nama toko, tagline, deskripsi mesin pencari (dengan pengingat 140-165 karakter), kata kunci (maksimal 15, masing-masing 40 karakter), gambar bagikan beserta pratinjau 137x72, kota, provinsi, WhatsApp (9-15 digit tanpa tanda plus), dan jam layanan. Panel FAQ: form tambah di atas, lalu daftar `<details>` berisi form edit dan tombol Sembunyikan/Tayangkan serta Hapus (konfirmasi). Pesan galat memakai kode: `teks`, `gambar`, `whatsapp`, `kata`, `faq`, `batas` (maksimal 40 FAQ). Tombol simpan identitas hanya aktif bermakna untuk OWNER; STAFF yang membuka halaman tetap melihat data tetapi aksinya ditolak dengan 404.

### 6.10 Notifikasi `/admin/notifikasi` (D-89)

Dua bagian. WhatsApp gateway: badge status (Terhubung / Menunggu pindai QR / Terputus / Gateway tidak berjalan), QR hidup dengan petunjuk pemindaian dan pemuatan ulang otomatis, serta form kirim pesan tes ke nomor E.164 (aktif hanya saat gateway terhubung). Email: daftar akun yang belum verifikasi email dengan tombol kirim ulang, lalu tabel 50 email terakhir (waktu, tujuan, jenis, status; alasan kegagalan tampil di bawah tujuan). Domain pengirim `spnbdigital.id` sudah diverifikasi di Resend (8 Des 2026), sehingga email terkirim dari `noreply@spnbdigital.id` ke semua pelanggan; kegagalan (bila ada) tetap tampil di log.

### 6.11 Riwayat pembelian pelanggan `/admin/pengguna/[id]` (D-87)

Kartu identitas (nama, peran, status, email, telepon, verifikasi, tanggal daftar) plus empat statistik: jumlah pesanan, lunas, total belanja (status dibayar ke atas), belum selesai. Lalu "Riwayat pesanan": setiap pesanan berisi nomor (tautan ke detail), waktu, total, status, dan per item: varian × jumlah, jumlah akun terkirim, garansi s.d., dan status item. Bagian "Akun yang sudah dikirim" merangkum semua item yang punya kredensial: produk, varian, waktu kirim, garansi, jumlah akun, dan berapa kali teks akun dibuka. Pelanggan tanpa pesanan mendapat empty state.

## 7. Pemetaan Status ke Tampilan

### 7.1 Status order

| Status | Label pelanggan | Warna | Catatan tampilan |
| --- | --- | --- | --- |
| `PENDING_PAYMENT` | Menunggu pembayaran | `--color-warn` | Tampilkan di halaman bayar dengan countdown |
| `PAID` | Pembayaran diterima | `--color-info` | QR diganti status, proses dimulai |
| `PROCESSING` | Sedang diproses | `--color-info` | Per item tampil di detail |
| `COMPLETED` | Selesai | `--color-ok` | Semua item `DELIVERED` |
| `PARTIALLY_COMPLETED` | Sebagian selesai | `--color-warn` | Wajib tampil dengan rincian per item |
| `PAYMENT_EXPIRED` | Kedaluwarsa | `--text-low` | CTA buat pesanan baru |
| `PAYMENT_FAILED` | Pembayaran gagal | `--color-danger` | Coba lagi |
| `CANCELLED` | Dibatalkan | `--text-low` | Riwayat |
| `REFUND_PENDING` | Refund diproses | `--color-warn` | Nominal dan metode |
| `REFUNDED` | Direfund | `--text-low` | Bukti |

### 7.2 Status item

| Status | Label pelanggan | Warna | Pesan pendek |
| --- | --- | --- | --- |
| `AWAITING_PAYMENT` | Menunggu pembayaran | `--color-warn` | Bayar untuk memproses |
| `QUEUED` | Dalam antrean | `--color-info` | Akan dikirim setelah pembayaran |
| `SENDING` | Sedang diproses | `--color-info` | Berlangsung |
| `RETRY_WAIT` | Menunggu antrean | `--color-warn` | Sistem akan mengulang otomatis |
| `WAITING_SUPPLIER_BALANCE` | Menunggu stok | `--color-warn` | Stok sedang tidak dapat diproses, tim kami menanganinya |
| `OUT_OF_STOCK` | Stok habis | `--color-danger` | Pilihan tunggu, ganti, atau refund ditawarkan |
| `RECONCILING` | Sedang diperiksa | `--color-warn` | Pembayaran diperiksa, tidak perlu tindakan |
| `NEEDS_REVIEW` | Perlu pemeriksaan | `--color-warn` | Tim kami meninjau pesanan ini |
| `MANUAL_PENDING` | Diproses manual | `--color-warn` | Diproses oleh tim |
| `DELIVERED` | Terkirim | `--color-ok` | Kredensial tampil |
| `REFUND_PENDING` / `REFUNDED` | Refund diproses / Direfund | `--color-warn` / `--text-low` | Nominal dan metode |

Aturan: pelanggan tidak pernah melihat istilah teknis (supplier, `RECONCILING`, `ORPHANED`, nama status mentah) di UI pelanggan (D-68); label di atas adalah satu-satunya yang tampil. Admin memakai label teknis persis seperti state machine.

## 8. Responsif

- Breakpoint: ≤479 (ponsel sempit), 480-767 (ponsel), 768-1023 (tablet), 1024-1279 (laptop), ≥1280 (desktop).
- Pelanggan: grid katalog 2 kolom di ponsel, 3 di tablet, 4 di desktop; halaman bayar satu kolom dengan QR maksimal lebar konten; keranjang dan checkout satu kolom, ringkasan menjadi sticky card di desktop.
- Admin: tabel tetap tabel di ≥1024; di bawah itu baris berubah menjadi kartu ringkas (hanya kolom kunci) di MVP; navigasi menjadi satu tombol "Menu panel admin" berbasis `<details>` berisi seluruh tautan (D-81), panel konten turun ke bawahnya, dan kontainer memakai `pb-28` agar baris terakhir tidak tertutup bottom navigation.
- Target sentuh minimal 44 px untuk aksi utama; titik navigasi banner memakai 24x24 px dengan pil 8 px di dalamnya, tautan footer dan teks sekunder memakai `min-h-[34px]`, chip urutan katalog `min-h-[30px]`; input font ≥16 px di ponsel untuk mencegah zoom otomatis iOS.
- Nilai panjang (email, `order_no`, kredensial) memakai `overflow-wrap: anywhere` (pola S&K yang sudah teruji).

## 9. Aksesibilitas dan Keamanan Tampilan

- Kontras teks di atas kaca gelap minimal 4,5:1; sudah diaudit pada pola S&K (veil + panel kaca). Badge status memakai teks, bukan warna saja.
- Fokus keyboard: cincin dua warna yang sudah ada (putih + cyan) terbaca di kartu terang maupun gelap.
- Halaman bayar: status diumumkan lewat `aria-live="polite"`; countdown tetap terbaca screen reader; QR punya teks alternatif "Kode QR pembayaran sebesar Rp…".
- `CredentialReveal`: tidak pernah autofocus, tidak dipilih otomatis; aksi tampil memerlukan klik dan tercatat.
- Halaman kredensial memakai `Cache-Control: no-store`; tidak ada kredensial di log, toast, atau notifikasi (FR-WA-01, D-26).
- Semua input dengan label; error dirangkum di atas form dan merujuk kolom.

## 10. Aset dan Konten yang Dibutuhkan

| Item | Keterangan | Status |
| --- | --- | --- |
| Gambar produk | Dikelola admin (D-08). Fallback: tile gradien brand + inisial produk, rasio 1:1 | U-32 |
| Copywriting halaman | Hero, keunggulan, cara beli, FAQ, kebijakan garansi | Menyusul dari pemilik; draft bisa dibuat |
| Kebijakan privasi | Isi diputuskan pemilik (UU PDP, PRD §8) | Menyusul |
| Logo SPNB DIGITAL | Sudah ada (`public/assets/logo.png`) dan dipakai | Siap |
| Ikon produk | Garis 1,9 px sesuai `Glyphs.tsx` | Siap |
| U-31 | Penempatan domain link-in-bio, S&K, dan toko | **Terjawab 5 Desember 2026**: link-in-bio tetap `spnbdigital.id`, S&K `snk.spnbdigital.id`, toko `store.spnbdigital.id` (lihat D-66) |

## 11. Kriteria Penerimaan UI/UX

1. Setiap halaman pelanggan dan admin punya spec state: loading, empty, error, success; tidak ada data view tanpa ketiganya.
2. Semua status order dan item memakai label dan warna dari tabel bagian 7, tanpa pengecualian ad hoc.
3. Kredensial default tertutup di semua permukaan; membuka memicu pencatatan audit; halaman memakai `no-store`.
4. Harga selalu `Rp` + integer tanpa desimal; waktu selalu WIB dengan label zona di halaman pesanan.
5. Satu aksi utama per halaman; tombol utama tidak pernah bersaing dengan dua CTA sekelas.
6. Di 390 px tidak ada overflow horizontal di semua halaman pelanggan; target sentuh ≥44 px.
7. Varian habis atau `ORPHANED` tidak bisa dibeli dan tidak dirender sebagai pilihan.
8. Checkout menolak dengan pesan netral saat saldo supplier kurang atau katalog basi, tanpa membuka detail internal.
9. Nama dan deskripsi supplier tidak muncul di UI pelanggan mana pun.
10. Semua form punya label terlihat, error inline, dan status loading; semua ikon punya teks alternatif.
11. Setiap halaman publik yang diindeks punya kanonik absolut, satu `h1`, deskripsi unik, dan schema yang cocok; halaman filter dan privat memakai `noindex, follow` (D-83).
12. Identitas toko yang diubah di `/admin/konten` langsung tampil di judul, deskripsi, Open Graph, dan schema semua halaman tanpa deploy ulang (D-82).
13. Gambar produk yang diunggah tampil di kartu dan detail dalam hitungan detik tanpa deploy; tanpa gambar, kartu tetap benar memakai tile huruf (D-86).
14. Setiap pelanggan punya satu halaman riwayat yang menjawab "pesanan apa saja, sudah terkirim apa belum, garansi sampai kapan" tanpa membuka pesanan satu per satu (D-87).
15. Produk stok akun terkirim otomatis dalam hitungan detik setelah pembayaran terverifikasi; bila stok akun kurang, item muncul di antrean admin dengan alasan jumlah, dan tidak pernah terkirim sebagian (D-88).
16. Status gateway WhatsApp dan QR pemindaian bisa dibuka dari panel admin tanpa akses server; setiap email transaksional meninggalkan jejak status beserta alasan kegagalannya di panel yang sama (D-89).

## 12. SEO dan Metadata (D-83)

- **Sumber kebenaran**: `app_settings` (D-82). Judul memakai pola `%s — nama toko`; beranda memakai `nama toko — tagline`.
- **Kanonik**: absolut, satu per halaman (`absoluteUrl`), tanpa parameter filter.
- **Indeks**: beranda, `/katalog` polos, `/p/[slug]`, `/artikel` polos, `/artikel/[slug]`, `/faq`, `/garansi`, `/syarat-ketentuan`, `/makassar`. `noindex, follow` untuk `/katalog?q=`, `?kategori=`, `?urut=`, `?hal>1`, `/artikel?tag=`, `/artikel?hal>1`, dan seluruh halaman privat (`/masuk`, `/daftar`, `/akun`, `/pesanan*`, `/pesan/*`, `/keranjang`, `/checkout`, `/lupa-password`, `/reset-password`, `/verifikasi-email`, `/admin`).
- **Schema**: `Store` + `LocalBusiness` (alamat Makassar, `areaServed` kota dan negara, `priceRange`, `paymentAccepted`, `slogan`, jam layanan) dan `WebSite` + `SearchAction` di layout; `BreadcrumbList` di katalog, produk, artikel, FAQ, makassar; `Product` + `AggregateOffer` di detail produk; `BlogPosting` di detail artikel; `FAQPage` di `/faq`.
- **Judul dan deskripsi per halaman**: katalog (`Katalog akun premium murah`), produk (`<nama> mulai Rp…`), artikel (`judul`), FAQ, garansi, makassar (kata kunci lokal).
- **Berkas**: `src/app/sitemap.ts` dan `src/app/robots.ts` digenerate server; `robots.txt` menutup `/admin`, `/api/`, dan halaman privat, serta menyebut `sitemap` dan `host`.
- **Gambar bagikan**: `/assets/og.png` 1200x630 (gradasi brand, logo, tagline, "Makassar · Sulawesi Selatan · QRIS").

## 13. Dokumen Berikutnya

1. Wireframe visual halaman kunci (beranda, katalog, detail, keranjang, halaman bayar, detail pesanan, matriks visibilitas admin) di kanvas, berdasarkan dokumen ini.
2. Master Prompt dan task bertahap untuk AI Agent (Fase A sampai D), termasuk instruksi pengujian dan deployment.
