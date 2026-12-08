# SPNB DIGITAL - Decision Log & PRD v0.2

Status: Draft 0.2 | Tanggal: 30 November 2026 | Penyusun: System Architect & Analyst Dokumen ini menjadi acuan utama. Dokumen berikutnya (Integrasi Premiumisme, Arsitektur, ERD, UI/UX, Master Prompt) wajib konsisten dengannya.

## 1. Tujuan dan Ruang Lingkup

**Tujuan.** Membangun platform e-commerce produk digital premium SPNB DIGITAL di `store.spnbdigital.id`. Pelanggan membayar ke SPNB DIGITAL lewat QRIS (DOKU). Sistem membeli stok dari Premiumisme memakai saldo reseller, lalu mengirim hasilnya ke halaman pesanan pelanggan.

**Dalam ruang lingkup:** autentikasi pelanggan, katalog, keranjang, checkout QRIS, pemenuhan order otomatis ke Premiumisme, halaman pesanan, notifikasi WhatsApp, garansi/klaim/refund (dicatat sistem), panel admin, monitoring saldo supplier.

**Di luar ruang lingkup (MVP):** metode bayar selain QRIS, saldo/deposit pelanggan, kupon, program afiliasi, aplikasi mobile native, top-up supplier otomatis, refund otomatis via API DOKU.

**Referensi bukti.** (a) Dokumen API Premiumisme, (b) hasil `GET /products` nyata, (c) pernyataan pemilik tentang DOKU. Bila dokumen dan respons nyata berbeda, **respons nyata dianggap bukti**.

## 2. Decision Log

| ID | Keputusan | Status |
| --- | --- | --- |
| D-01 | Stack: Next.js + TypeScript + Tailwind CSS, Node.js, PostgreSQL + Prisma, REST, deployment VPS | Final |
| D-02 | Pembayaran pelanggan: DOKU, **hanya QRIS** | Final |
| D-03 | Login: Google OAuth **dan** email + password. Menggantikan asumsi lama | Final |
| D-04 | Harga jual = harga modal + markup (aturan rinci di bagian 5) | Final; rincian: rancangan |
| D-05 | Pengiriman: halaman pesanan (sumber utama) + notifikasi WhatsApp | Final |
| D-06 | Domain `store.spnbdigital.id`, hosting VPS | Final |
| D-07 | Garansi dan refund: kebijakan ditentukan pemilik; sistem dibuat configurable | Final |
| D-08 | Gambar, kategori, deskripsi dikelola lewat halaman admin | Final |
| D-09 | Ketidakkonsistenan dokumen API dianggap contoh. **Direvisi oleh D-10**: katalog nyata memang berbeda dari dokumen (`nama`, `harga`, `stok`, `variasi`) | Direvisi |
| D-10 | Semua respons Premiumisme dibaca lewat adapter layer dengan validasi skema (mis. Zod), lalu dipetakan ke model internal | Rancangan |
| D-11 | Contract test terjadwal; bila skema berubah, sinkronisasi berhenti dan admin diberi alert | Rancangan |
| D-12 | Kunci pemetaan variasi: `(supplier_product_id, supplier_variation_name)`. Nama disimpan persis seperti aslinya dan dikirim apa adanya ke `POST /order` | Rancangan |
| D-13 | Nama tampilan, durasi, dan tipe dikelola admin, terpisah dari nama supplier | Rancangan |
| D-14 | Variasi supplier yang hilang atau berubah nama otomatis berstatus `ORPHANED` (tidak dijual) dan memicu alert. Sistem tidak menebak kecocokan | Rancangan |
| D-15 | `accounts[]` disimpan sebagai teks opak terenkripsi, tidak di-parse | Rancangan |
| D-16 | Tiap item punya field admin Tipe Pengiriman dan Panduan Penggunaan | Rancangan |
| D-17 | Stok supplier dicek ulang saat membuat pembayaran dan sesaat sebelum `POST /order`. Stok lokal hanya cache | Rancangan |
| D-18 | Stok habis (409) setelah pelanggan membayar: item masuk `OUT_OF_STOCK`, admin memilih tunggu restock, ganti variasi, atau refund | Rancangan |
| D-19 | Harga jual wajib menutup modal + biaya QRIS + margin minimum nominal. Yang tidak memenuhi tidak bisa dipublikasikan tanpa konfirmasi eksplisit admin | Rancangan |
| D-20 | Angka `terjual` dari supplier tidak ditampilkan ke pelanggan | Rancangan |
| D-21 | Deskripsi dan tautan S&K supplier tidak ditampilkan ke pelanggan; hanya disimpan untuk referensi admin | Rancangan |
| D-22 | Produk hasil sinkronisasi masuk berstatus `DRAFT`; hanya yang dipublikasikan admin tampil | Rancangan |
| D-23 | Model checkout: **keranjang**, satu pembayaran QRIS untuk banyak item | Final |
| D-24 | Status pemenuhan dicatat **per item pesanan**, bukan hanya per order. Alasan: pada keranjang, sebagian item bisa berhasil dan sebagian gagal. Ini memperbarui rancangan status sebelumnya | Rancangan |
| D-25 | Biaya QRIS memakai parameter `fee_rate` (default 0,7%, configurable), ditanggung dalam harga jual (tidak ditampilkan sebagai baris biaya terpisah secara default) | Rancangan |
| D-26 | WhatsApp lewat penyedia pihak ketiga dengan adapter yang bisa diganti. WhatsApp hanya mengirim notifikasi + tautan pesanan, **tidak pernah mengirim kredensial akun** | Rancangan |
| D-27 | Premiumisme memakai akun/API key **khusus website** (dikonfirmasi pemilik: akun Premiumisme terpisah untuk website) | Final |
| D-28 | Refund MVP: dicatat dan dilacak di sistem, dieksekusi manual oleh admin (cara eksekusi menunggu dokumentasi DOKU) | Rancangan |
| D-29 | Top-up saldo supplier dipicu manual oleh admin dari dashboard; tidak ada top-up otomatis | Rancangan |
| D-30 | Order ke supplier lewat antrean ber-concurrency 1; `POST /order` dikirim sekali per item; tidak ada retry otomatis bila hasilnya ambigu | Rancangan |
| D-31 | Admin wajib 2FA (TOTP) dan seluruh aksi admin tercatat di audit log | Rancangan |
| D-32 | Waktu disimpan UTC; tampilan default WIB, dapat diubah di pengaturan | Rancangan |

### 2.1 Tambahan Revisi 0.2 (30 November 2026)

Revisi ini mencatat jawaban pemilik tentang akun Premiumisme, akun DOKU, penyedia WhatsApp, dan produk yang dinonaktifkan. D-27 kini final.

| ID | Keputusan | Status |
| --- | --- | --- |
| D-33 | Akun DOKU bertipe **Perseorangan**. Ketentuan akun ini (limit transaksi harian/bulanan, kategori usaha yang diizinkan, tarif MDR, batas pencairan) belum diverifikasi, lihat U-13. Sistem menyediakan parameter `batas_penjualan_harian` agar penjualan tidak melampaui limit yang kelak diketahui | Final (akun); parameter: rancangan |
| D-34 | Penyedia WhatsApp tetap pihak ketiga, nama penyedia belum dipilih (U-11). Penyedia dipilih setelah memenuhi kriteria: bisa mengirim pesan berbasis template, melaporkan status pengiriman, dan mendukung nomor Indonesia. Pemilihan tidak mengubah desain karena memakai adapter (FR-WA-04) | Final (pihak ketiga); penyedia: menunggu |
| D-35 | Produk Email Fresh, DANA Fresh, GSuite Payment, dan Getcontact dinonaktifkan oleh pemilik. Mereka diberi status `BLOCKED`: tidak bisa dipublikasikan, dan sinkronisasi katalog tidak boleh mengubah status ini. Membuka blokir hanya bisa dilakukan Owner dengan alasan tertulis dan tercatat di audit log | Final |
| D-36 | Halaman admin **Visibilitas Produk** (FR-ADM-10) menentukan produk dan variasi mana yang tampil ke pelanggan. Produk hanya bisa dipublikasikan bila checklist kesiapan terpenuhi | Rancangan |
| D-37 | Field garansi wajib diisi sebelum publikasi, tetapi boleh bernilai "Tanpa garansi". Dengan begitu kebijakan garansi yang Anda tetapkan nanti tetap bisa diisi per produk tanpa menghambat pengembangan | Rancangan |

**Status visibilitas produk dan variasi:**

| Status | Arti | Tampil ke pelanggan | Siapa yang bisa mengubah |
| --- | --- | --- | --- |
| `DRAFT` | Baru dari sinkronisasi, belum ditinjau | Tidak | Admin |
| `PUBLISHED` | Dipublikasikan dan lolos checklist | Ya | Admin |
| `HIDDEN` | Disembunyikan sementara | Tidak | Admin |
| `BLOCKED` | Diblokir pemilik (D-35) | Tidak | Hanya Owner |
| `ORPHANED` | Tidak ditemukan atau berganti nama di supplier (D-14) | Tidak | Sistem; admin memetakan ulang |

Stok habis bukan status, melainkan kondisi turunan: variasi `PUBLISHED` dengan stok 0 tampil sebagai "Habis" dan tidak bisa dibeli.

**Checklist kesiapan publikasi (wajib lolos semua):** harga jual lolos aturan D-19, gambar terisi, kategori terisi, deskripsi terisi, tipe pengiriman dan panduan penggunaan terisi, field garansi terisi (D-37), dan variasi terpetakan ke supplier dengan sinkronisasi terakhir sukses.

**FR-ADM-10 (M) Visibilitas Produk:** tampilan matriks produk dan variasi dengan status, stok cache, harga modal, harga jual, dan hasil checklist. Admin dapat memfilter berdasarkan status, mengubah status satu per satu atau massal, dan melihat pratinjau tampilan pelanggan sebelum publikasi. Aksi pada produk `BLOCKED` ditolak untuk Staff.

**FR-ADM-11 (M) Daftar blokir awal:** seed awal menandai keempat produk pada D-35 sebagai `BLOCKED`. AI Agent mengambil ID produk supplier dari respons `GET /products` nyata, bukan dari ketikan manual, dan hasil pemetaan dicek oleh pemilik sebelum rilis.

**U-13 (baru):** ketentuan akun DOKU Perseorangan belum diketahui, termasuk apakah QRIS dinamis tersedia untuk akun ini, apakah penjualan akun/langganan digital diizinkan, serta limit dan jadwal pencairan. Mohon dicek di dashboard atau ke pihak DOKU. Tarif 0% UMI tidak boleh diasumsikan sampai ada konfirmasi tertulis.

### 2.2 Pembaruan 30 November 2026 (setelah pembacaan dokumentasi DOKU)

- **U-13 terjawab oleh pemilik:** akun DOKU Perseorangan sudah terdaftar, QRIS dinamis aktif, dan penjualan akun/langganan digital diizinkan. Limit dan jadwal pencairan diatur pemilik nanti, jadi `batas_penjualan_harian` (D-33) tetap parameter fleksibel.
- **U-01 terjawab sebagian:** endpoint generate, query, refund, dan cancel QRIS sudah terdokumentasi. Rinciannya ada di dokumen terpisah *Analisis Integrasi DOKU QRIS v0.1* (D-38 sampai D-49, U-14 sampai U-22).
- **D-28 diperbarui:** refund via API DOKU tersedia untuk penerbit tertentu, sehingga refund otomatis menjadi opsi fase C. Selama belum diuji di sandbox, refund tetap manual.
- **FR-PAY-06 dan FR-PAY-07 diperbarui:** status `PAID` hanya ditetapkan setelah Query QRIS dari server mengonfirmasi status sukses dan nominal sesuai. Notifikasi DOKU hanya memicu query (D-41), karena format notifikasi QRIS versi SNAP belum terverifikasi (U-14).
- **Contoh respons order Premiumisme yang dikirim pemilik** identik dengan contoh di dokumentasi (ID `API-18112026-DADB52`, harga 500), bukan hasil pembelian nyata. U-04 sampai U-07 tetap terbuka.

**Pembaruan lanjutan (30 November 2026):**

- **U-16 ditutup:** tarif MDR 0,7% dikonfirmasi pemilik dari akun DOKU-nya sendiri. `fee_rate` default 0,7% (D-25) tetap berlaku.
- **U-17:** pemilik menyatakan sudah terdaftar dan memakai akun DOKU yang sama di situs lain. Akses Direct API dianggap tersedia dan dibuktikan saat uji sandbox.
- **Akun DOKU dipakai bersama situs lain:** muncul D-51 sampai D-54 (awalan `SPNB-`, jangan ubah Notification URL, limit bersama, kredensial terpisah). Rinciannya ada di *Analisis Integrasi DOKU QRIS*, bagian 8.1.
- **Respons nyata `POST /order` diterima** dan menunjukkan tiga perbedaan dari dokumentasi: format ID transaksi, pemisah akun berupa `|` bukan `:`, dan tidak adanya `balance_after`. Akibatnya FR-FUL-07 diperbarui: saldo supplier diambil lewat `GET /balance` setelah tiap order (D-50). Rinciannya ada di *Spesifikasi Integrasi Premiumisme v0.1*.
- **U-04 terjawab sebagian:** format akun untuk Account Basic terbukti `email|password`. Format untuk Voucher, Link, dan Website masih terbuka.

## 3. Informasi Belum Terverifikasi

Item berikut **tidak boleh diasumsikan** oleh AI Agent. Rancangan dibuat defensif dan tiap item punya tes verifikasi.

| ID | Item | Dampak |
| --- | --- | --- |
| U-01 | Dokumentasi DOKU QRIS: endpoint, skema signature notifikasi, masa berlaku QR, cek status, refund, settlement, batas minimal/maksimal transaksi | Spesifikasi integrasi DOKU belum bisa ditulis |
| U-02 | MDR 0,7% (non-UMKM) dan 0% (UMI pada batas tertentu) berasal dari pernyataan pemilik, belum dari kontrak atau dokumen DOKU. Kategori merchant dan batas UMI harus dipastikan | Perhitungan margin |
| U-03 | Hasil pembelian uji belum diterima | Lihat U-04 sampai U-07 |
| U-04 | Format `accounts[]` untuk produk non email:password (Voucher, Link, Website, Manual) | Tampilan halaman pesanan |
| U-05 | Arti stok dan `quantity` untuk paket "5 Akun" / "10 pcs" (per paket atau per akun) | Validasi keranjang. Diputuskan per paket oleh pemilik 2026-12-02 (`docs/decisions/cart.md`); T-05 tetap validasi lapangan opsional. |
| U-06 | Respons nyata `POST /order`, `GET /orders`, `GET /orders/{id}`, termasuk daftar status; apakah `GET /orders/{id}` berlaku untuk ID `TOPUPAPI-...` | Rekonsiliasi |
| U-07 | Zona waktu field `waktu` | Pencocokan transaksi |
| U-08 | Format header `Retry-After` | Penanganan 429 |
| U-09 | Kebijakan penggantian akun, masa berlaku, dan S&K Premiumisme | Garansi |
| U-10 | Skema nyata `GET /products/{id}` | Adapter |
| U-11 | Penyedia WhatsApp pihak ketiga yang dipilih | Notifikasi |
| U-12 | SLA/uptime Premiumisme | Ekspektasi pelanggan |

## 4. Aktor dan Peran

- **Tamu (belum login):** melihat katalog, mencari, membaca produk. Tidak bisa checkout.
- **Pelanggan:** login, mengelola keranjang, membayar, melihat pesanan dan kredensial, mengajukan klaim garansi.
- **Admin:** mengelola katalog, harga, pesanan, antrean review, klaim, refund, pengaturan, dan monitoring supplier. Peran dibuat berjenjang (Owner dan Staff) agar hak akses bisa dibatasi.
- **Sistem terjadwal:** sinkronisasi katalog, pemantau saldo, pekerja antrean order, rekonsiliasi, kedaluwarsa pembayaran.
- **Sistem eksternal:** Premiumisme API, DOKU (QRIS), Google OAuth, penyedia WhatsApp.

## 5. Model Harga

**Rumus.** Harga jual minimum per variasi = `ceil((modal + margin_min) / (1 - fee_rate))`, lalu dibulatkan ke atas ke kelipatan `rounding_step`.

**Parameter default (usulan, configurable di admin):** `fee_rate` = 0,7%, `margin_min` = Rp500, `rounding_step` = Rp100, markup default = 15% per kategori dengan override per variasi.

**Contoh ilustrasi:** modal Rp1.250 menghasilkan batas bawah (1.250 + 500) / 0,993 = 1.763, dibulatkan menjadi Rp1.800. Modal Rp23.000 dengan markup 15% = Rp26.450, dibulatkan Rp26.500, dan lolos batas bawah.

**Aturan:**

- Harga dikunci (snapshot) pada pesanan saat checkout dan tidak berubah setelahnya.
- Bila modal naik sehingga harga jual saat ini di bawah batas bawah, item otomatis disembunyikan dari checkout dan admin diberi alert.
- Biaya QRIS dihitung pada total transaksi, sedangkan pemenuhan batas bawah dihitung per item secara proporsional. Karena biaya berupa persentase, keduanya konsisten. Bila ternyata DOKU mengenakan biaya tetap per transaksi (U-01/U-02), rumus harus direvisi dan ditambah minimum total keranjang.
- Setiap pesanan menyimpan `modal_snapshot` dan `fee_estimate` agar laporan laba akurat.

## 6. Kebutuhan Fungsional

Prioritas: **M** = wajib MVP, **L** = fase berikutnya.

### 6.1 Autentikasi dan Akun

- FR-AUTH-01 (M): Login/daftar dengan Google OAuth. Penautan ke akun email yang sudah ada hanya jika email Google berstatus terverifikasi.
- FR-AUTH-02 (M): Daftar dan login email + password dengan verifikasi email wajib sebelum checkout.
- FR-AUTH-03 (M): Reset password lewat tautan sekali pakai berbatas waktu.
- FR-AUTH-04 (M): Password di-hash dengan argon2id; ada pembatasan percobaan login dan penguncian sementara.
- FR-AUTH-05 (M): Sesi memakai cookie `HttpOnly`, `Secure`, `SameSite=Lax`, dengan perlindungan CSRF.
- FR-AUTH-06 (M): Profil berisi nama, email, nomor WhatsApp format +62 (validasi format), dan persetujuan (opt-in) notifikasi WhatsApp.
- FR-AUTH-07 (L): Verifikasi nomor WhatsApp dengan OTP.

### 6.2 Katalog

- FR-CAT-01 (M): Tampilan produk dan variasi berasal dari konten admin (D-08, D-21), bukan dari teks supplier.
- FR-CAT-02 (M): Pencarian, filter kategori, dan urutan harga.
- FR-CAT-03 (M): Stok ditampilkan sebagai status: Tersedia, Terbatas, Habis, dengan ambang batas yang diatur admin.
- FR-CAT-04 (M): Variasi dengan stok 0 atau berstatus `ORPHANED` tidak bisa dibeli.
- FR-CAT-05 (M): Halaman produk menampilkan durasi, tipe pengiriman, panduan penggunaan, dan ringkasan garansi dari konten admin.
- FR-CAT-06 (M): Bukti sosial hanya dihitung dari transaksi SPNB DIGITAL sendiri (D-20).

### 6.3 Keranjang

- FR-CART-01 (M): Keranjang tersimpan di server untuk pengguna login. Maksimal 10 baris item dan batas `quantity` per baris, keduanya configurable.
- FR-CART-02 (M): `quantity` tidak boleh melebihi stok yang diketahui, dengan memperhatikan U-05.
- FR-CART-03 (M): Harga di keranjang hanya tampilan. Harga final selalu dihitung ulang di server saat checkout.
- FR-CART-04 (M): Item yang berubah harga, menjadi habis, atau `ORPHANED` ditandai dan harus dikonfirmasi pelanggan.

### 6.4 Checkout dan Pembayaran QRIS

- FR-PAY-01 (M): Checkout memvalidasi ulang di server: harga, stok (live ke Premiumisme), margin minimum, dan saldo supplier yang tersedia (saldo dikurangi modal pesanan yang sedang berjalan).
- FR-PAY-02 (M): Bila saldo supplier tidak cukup, checkout ditolak dengan pesan netral "stok sedang tidak dapat diproses" dan admin diberi alert. Pelanggan tidak diminta membayar.
- FR-PAY-03 (M): Sistem membuat order `PENDING_PAYMENT` dengan harga terkunci lalu membuat QRIS dinamis lewat DOKU. Pelanggan melihat QR, nominal, dan hitung mundur.
- FR-PAY-04 (M): Masa berlaku pembayaran configurable; nilai pastinya mengikuti DOKU (U-01).
- FR-PAY-05 (M): Browser memantau status lewat API internal SPNB DIGITAL (bukan langsung ke DOKU).
- FR-PAY-06 (M): Notifikasi pembayaran DOKU diterima di endpoint khusus, diverifikasi signature-nya, nominalnya dicocokkan dengan order, dan diproses idempoten (batasan unik pada ID transaksi DOKU).
- FR-PAY-07 (M): Cadangan: pekerja terjadwal memeriksa status pembayaran yang masih menunggu, bila DOKU menyediakan cek status (U-01).
- FR-PAY-08 (M): Pembayaran masuk setelah order kedaluwarsa atau nominal tidak sesuai masuk antrean review admin dan tidak diproses otomatis.

### 6.5 Pemenuhan Order ke Premiumisme

- FR-FUL-01 (M): Setelah order `PAID`, setiap item masuk antrean. Item dengan variasi sama dalam satu order digabung menjadi satu `POST /order` dengan `quantity` bersangkutan.
- FR-FUL-02 (M): Antrean ber-concurrency 1 dan menghormati batas 20 order+topup per menit per key (D-30).
- FR-FUL-03 (M): Sebelum kirim, sistem mencatat saldo, waktu kirim, dan payload. `accounts[]` dari respons langsung dienkripsi dan disimpan dalam transaksi database yang sama dengan perubahan status.
- FR-FUL-04 (M): Penanganan hasil, lihat tabel di bagian 7.
- FR-FUL-05 (M): Item bertipe Manual tidak dianggap terkirim otomatis; masuk `MANUAL_PENDING` untuk diproses admin.
- FR-FUL-06 (M): Sinkronisasi katalog terjadwal (default tiap 60 detik, configurable) memperbarui cache stok dan harga modal, mendeteksi produk baru, variasi hilang, dan perubahan harga.
- FR-FUL-07 (M): Pemantau saldo (default tiap 5 menit dan setelah tiap order) dengan ambang peringatan yang diatur admin.
- FR-FUL-08 (M): Rekonsiliasi item `RECONCILING` mencocokkan produk, variasi, jumlah, waktu, dan selisih saldo dengan `GET /orders` terhadap transaksi yang belum diklaim order lokal. Bila ambigu, status menjadi `NEEDS_REVIEW`.

### 6.6 Halaman Pesanan dan Pengiriman

- FR-ORD-01 (M): Daftar pesanan milik pelanggan dengan paginasi, filter status, dan pencarian ID pesanan.
- FR-ORD-02 (M): Detail pesanan menampilkan status per item. Kredensial disembunyikan secara default dan ditampilkan lewat tombol "Tampilkan", dengan tombol salin. Setiap tampil dicatat di audit log.
- FR-ORD-03 (M): Hanya pemilik pesanan yang bisa melihat kredensial (pencegahan IDOR), dan jawaban diberi header `Cache-Control: no-store`.
- FR-ORD-04 (M): Panduan Penggunaan dan ringkasan garansi dari admin ditampilkan bersama kredensial.
- FR-ORD-05 (M): Status pembayaran dan pemenuhan terlihat jelas, termasuk pesan jika item tertunda atau gagal.

### 6.7 Notifikasi WhatsApp

- FR-WA-01 (M): Notifikasi (pembayaran diterima, pesanan selesai, item tertunda/gagal, refund, klaim) hanya berisi ringkasan dan tautan ke halaman pesanan. **Tidak ada kredensial.**
- FR-WA-02 (M): Pengiriman lewat antrean dengan retry terbatas dan log hasil; kegagalan WhatsApp tidak pernah menggagalkan pesanan.
- FR-WA-03 (M): Hanya dikirim bila pelanggan opt-in dan nomor valid.
- FR-WA-04 (M): Adapter penyedia WhatsApp dapat diganti tanpa mengubah logika bisnis.
- FR-WA-05 (M): Notifikasi admin (saldo rendah, review, skema berubah) lewat WhatsApp atau email.

### 6.8 Garansi, Klaim, dan Refund

- FR-WAR-01 (M): Per item admin mengatur masa garansi (hari) dan teks syarat. Nilai default kosong sampai pemilik menetapkan kebijakan.
- FR-WAR-02 (M): Pelanggan mengajukan klaim dari detail pesanan selama masa garansi, dengan alasan dan lampiran opsional.
- FR-WAR-03 (M): Admin memutuskan: setujui penggantian (order baru ke supplier atau penugasan manual), tolak, atau refund. Keputusan dan alasannya tercatat.
- FR-WAR-04 (M): Refund memiliki status `REFUND_PENDING`, `REFUNDED`, dan `REFUND_REJECTED`, serta mencatat nominal, metode, dan bukti. Eksekusi pembayaran manual (D-28).
- FR-WAR-05 (M): Refund parsial per item untuk order keranjang yang sebagian gagal.

### 6.9 Panel Admin

- FR-ADM-01 (M): Manajemen katalog: sinkronisasi, publikasi/sembunyikan, nama tampilan, gambar, kategori, deskripsi, tipe pengiriman, panduan penggunaan, garansi, urutan.
- FR-ADM-02 (M): Manajemen harga: aturan markup, override per variasi, peringatan margin (D-19).
- FR-ADM-03 (M): Manajemen pesanan dan antrean review (`NEEDS_REVIEW`, `OUT_OF_STOCK`, `MANUAL_PENDING`, pembayaran anomali).
- FR-ADM-04 (M): Dashboard supplier: saldo, saldo yang sudah "dicadangkan" untuk order berjalan, pemicu top-up (D-29), kesehatan API, hasil contract test.
- FR-ADM-05 (M): Manajemen klaim dan refund.
- FR-ADM-06 (M): Pengguna dan peran admin, 2FA, audit log yang tidak dapat diubah dari UI.
- FR-ADM-07 (M): Pengaturan: `fee_rate`, `margin_min`, `rounding_step`, ambang stok, interval sinkronisasi, masa berlaku pembayaran, zona waktu.
- FR-ADM-08 (M): Laporan dasar: penjualan, laba (memakai snapshot), pesanan bermasalah.
- FR-ADM-09 (M): Kredensial di panel admin ditutup secara default; membukanya membutuhkan aksi eksplisit dan tercatat.

## 7. Alur Pesanan dan State Machine

**Status order (level pembayaran):** `PENDING_PAYMENT` -> `PAID` -> `PROCESSING` -> `COMPLETED` atau `PARTIALLY_COMPLETED`. Cabang: `PAYMENT_EXPIRED`, `PAYMENT_FAILED`, `CANCELLED`, `REFUND_PENDING`, `REFUNDED`.

**Status item (level pemenuhan):**

```mermaid
stateDiagram-v2
    [*] --> QUEUED: order PAID
    QUEUED --> SENDING
    SENDING --> DELIVERED: 200 + accounts
    SENDING --> RETRY_WAIT: 429
    RETRY_WAIT --> QUEUED: setelah Retry-After
    SENDING --> WAITING_SUPPLIER_BALANCE: 402
    WAITING_SUPPLIER_BALANCE --> QUEUED: saldo cukup
    SENDING --> OUT_OF_STOCK: 409
    SENDING --> RECONCILING: timeout atau 5xx
    RECONCILING --> DELIVERED: cocok dengan riwayat
    RECONCILING --> NEEDS_REVIEW: ambigu
    SENDING --> NEEDS_REVIEW: 400, 401, 403, 404
    QUEUED --> MANUAL_PENDING: tipe Manual
    OUT_OF_STOCK --> QUEUED: restock
    OUT_OF_STOCK --> REFUND_PENDING
    NEEDS_REVIEW --> DELIVERED: admin
    NEEDS_REVIEW --> REFUND_PENDING: admin
    MANUAL_PENDING --> DELIVERED: admin
    REFUND_PENDING --> REFUNDED
    DELIVERED --> [*]
    REFUNDED --> [*]
```

**Penanganan hasil `POST /order` (default):**

| Hasil | Arti menurut dokumen | Tindakan sistem |
| --- | --- | --- |
| 200 + `accounts` | Berhasil | Enkripsi, simpan, tandai `DELIVERED`, kirim notifikasi |
| 402 | Saldo supplier kurang, saldo tidak berubah | `WAITING_SUPPLIER_BALANCE`, alert kritis admin, lanjut otomatis setelah saldo cukup |
| 409 | Stok habis, saldo dikembalikan | `OUT_OF_STOCK`, antrean review admin (D-18) |
| 429 | Rate limit | Tunggu `Retry-After` (parser mendukung detik dan HTTP-date, fallback exponential backoff), antre ulang |
| Timeout, 5xx, koneksi putus setelah kirim | Hasil tidak diketahui | **Tanpa retry.** `RECONCILING` |
| 400, 404 | Parameter/produk tidak valid | `NEEDS_REVIEW` dan tandai produk bermasalah |
| 401, 403 | Key salah atau akun diblokir | Circuit breaker: hentikan seluruh pemenuhan, alert kritis |

**Catatan penting.** `GET /orders` hanya memuat 50 transaksi terakhir. Rekonsiliasi harus berjalan cepat setelah kejadian ambigu, sebelum riwayat tergeser. Karena itu rekonsiliasi dipicu otomatis maksimal beberapa menit setelah timeout.

## 8. Kebutuhan Non-Fungsional

- **Keamanan (wajib):** API key dan semua secret hanya di backend (environment variable, file tidak masuk repositori, izin file terbatas). Kredensial akun dienkripsi AES-256-GCM dengan kunci terpisah dari database, dan kunci dicadangkan secara terpisah karena kehilangan kunci berarti kehilangan seluruh kredensial. Kredensial, API key, dan token tidak boleh muncul di log. Seluruh input divalidasi di server. Harga tidak pernah dipercaya dari klien. HTTPS, HSTS, CSP, dan rate limiting pada login, checkout, dan endpoint notifikasi.
- **Privasi:** data pribadi minimal (nama, email, nomor WhatsApp), mengikuti UU PDP. Kebijakan Privasi dan retensi data perlu disusun. Isinya diputuskan pemilik.
- **Keandalan:** pemrosesan idempoten pada notifikasi DOKU; transaksi database untuk perubahan status penting; backup PostgreSQL harian dengan salinan di luar VPS dan uji pemulihan.
- **Performa (usulan target):** halaman katalog dimuat < 2,5 detik di jaringan seluler normal; respons API internal p95 < 500 ms (di luar panggilan supplier).
- **Responsif:** mobile-first, karena sebagian besar pelanggan memakai ponsel.
- **Observabilitas:** log terstruktur dengan ID korelasi per pesanan, metrik antrean, alert saldo, alert skema, dan alert error pemenuhan.
- **Skalabilitas:** batas 20 order per menit per key adalah batas keras throughput pemenuhan. Antrean harus transparan ke pelanggan bila padat. Bila volume melebihi batas ini, perlu pembicaraan dengan Premiumisme.

## 9. Tahapan Rilis

1. **Fase A (fondasi):** autentikasi, adapter Premiumisme, sinkronisasi katalog, admin katalog dan harga.
2. **Fase B (transaksi):** keranjang, checkout QRIS DOKU, antrean pemenuhan, rekonsiliasi, halaman pesanan.
3. **Fase C (operasional):** notifikasi WhatsApp, klaim dan refund, dashboard supplier, laporan.
4. **Fase D (peluncuran):** pengujian menyeluruh, hardening keamanan, deployment VPS, uji beta tertutup.

## 10. Risiko Utama

| Risiko | Mitigasi |
| --- | --- |
| Pelanggan sudah bayar tetapi supplier gagal (stok 409, saldo 402, timeout) | State machine per item, refund parsial, antrean review, cek saldo dan stok sebelum menerima pembayaran |
| Order ganda ke supplier karena tidak ada idempotency key | Satu pengiriman per item, tanpa retry pada hasil ambigu, rekonsiliasi |
| Biaya gateway melebihi margin pada item murah | Rumus harga minimum, margin nominal, peringatan admin |
| Saldo supplier tunggal habis | Pemantau dan alert, cadangan saldo, top-up manual terjadwal |
| Kredensial bocor | Enkripsi, tanpa kredensial di WhatsApp dan log, audit tampilan |
| Perubahan skema atau harga supplier | Adapter, contract test, status `ORPHANED` |
| Ketergantungan pada satu supplier dan satu VPS | Rencana cadangan dan monitoring; dibahas di dokumen arsitektur |
| Kepatuhan: penjualan ulang akun dapat melanggar S&K layanan pihak ketiga, dan sebagian kategori (akun email, e-wallet, nomor pelacak) sensitif secara hukum dan reputasi | Seluruh produk mulai dari `DRAFT`; pemilik meninjau kategori sebelum publikasi dan memastikan kesesuaian dengan ketentuan DOKU sebagai merchant |
| Supplier dan DOKU tidak punya dokumentasi lengkap untuk beberapa perilaku | Daftar U-xx dan tes verifikasi pada fase awal |

## 11. Kriteria Penerimaan Tingkat Produk

1. Pelanggan dapat mendaftar dan login lewat Google maupun email+password, dan hanya akun terverifikasi yang bisa checkout.
2. Hanya produk yang dipublikasikan admin tampil, dengan konten dari admin.
3. Keranjang dengan banyak item menghasilkan satu QRIS dengan total yang dihitung server.
4. Notifikasi DOKU yang sama dikirim dua kali tidak menghasilkan order ganda ke supplier.
5. Setiap order yang `PAID` berakhir pada status final per item (`DELIVERED`, `REFUNDED`, atau berada di antrean review yang terlihat admin). Tidak ada item yang "menggantung" tanpa penanda.
6. Timeout simulasi pada `POST /order` tidak menyebabkan pengiriman ulang otomatis, dan memicu `RECONCILING`.
7. Kredensial hanya tampil bagi pemilik pesanan, tidak pernah muncul di log, WhatsApp, maupun respons yang di-cache.
8. Harga di bawah batas bawah tidak dapat dipublikasikan tanpa konfirmasi, dan checkout menolak item yang melanggar.
9. Perubahan nama variasi di supplier menonaktifkan item terkait dan mengirim alert.
10. API key Premiumisme tidak ditemukan di kode klien, repositori, maupun log.

## 12. Dokumen Berikutnya

1. Spesifikasi Integrasi Premiumisme (adapter, sinkronisasi, state machine rinci, rekonsiliasi, contract test, skenario uji).
2. Arsitektur sistem, ERD, dan skema database.
3. Spesifikasi integrasi DOKU QRIS (menunggu U-01).
4. UI/UX: sitemap, design system, wireframe, spesifikasi komponen.
5. Master Prompt dan task bertahap untuk AI Agent, termasuk instruksi testing dan deployment.
