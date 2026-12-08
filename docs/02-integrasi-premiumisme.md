# SPNB DIGITAL - Spesifikasi Integrasi Premiumisme API v0.1

Draft 0.1 | 30 November 2026 | Dasar: dokumen API Premiumisme, respons nyata `GET /products` (katalog lengkap), dan respons nyata satu `POST /order` (Account Basic, variasi Canva, quantity 1). Melengkapi Decision Log & PRD v0.2. Penomoran keputusan (D-xx) dan item belum terverifikasi (U-xx) melanjutkan dokumen sebelumnya.

## 1. Temuan Utama: Respons Nyata Berbeda dari Dokumentasi

Dua respons nyata sudah diterima. Hasilnya, dokumentasi tidak boleh dipakai sebagai kontrak. Respons nyata dianggap bukti.

| Aspek | Dokumentasi | Respons nyata | Dampak rancangan |
| --- | --- | --- | --- |
| Field katalog | `name`, `description`, `sold`, `stock`, `variations`, `price` | `nama`, `deskripsi`, `terjual`, `stok`, `variasi`, `harga` (plus `stok` per produk) | Adapter memetakan ke model internal (D-10) |
| Format ID transaksi | `API-18112026-DADB52` | `API-` diikuti deretan angka panjang, mis. `API-1796018917283829710` | ID diperlakukan sebagai string opak, tidak di-parse |
| Pemisah akun | `email:password` | `email\|password` (tanda `\|`) | Memperkuat D-15: `accounts[]` disimpan sebagai teks opak |
| Saldo setelah order | `balance_after` ada | **Tidak ada** pada respons nyata | Saldo wajib diambil ulang lewat `GET /balance` setelah tiap order (D-50) |
| Penamaan field order | `product`, `variation`, `unit_price`, `total` | **Field nyata: `product_id`** (bukan `product`); `unit_price`/`total` tidak diperlukan. Berbeda dari katalog yang berbahasa Indonesia | Adapter per endpoint, bukan satu skema bersama |

Hal yang **sudah terbukti**: `quantity` 1 menghasilkan `accounts` berisi 1 elemen, `unit_price` sama dengan `harga` di katalog (1000), dan `total` = `unit_price` x `quantity`.

## 2. Prinsip Integrasi

- API key Premiumisme hanya ada di backend. Akun Premiumisme khusus website (D-27).
- Semua pemanggilan lewat satu modul adapter. Tidak ada modul lain yang memanggil Premiumisme langsung.
- Setiap respons divalidasi dengan skema ketat untuk field wajib dan longgar untuk field tambahan (field tak dikenal diabaikan, field wajib hilang menggagalkan validasi).
- Teks yang berasal dari supplier (nama produk, nama variasi, akun) diperlakukan sebagai data tak tepercaya: di-escape saat ditampilkan dan tidak pernah dieksekusi.

## 3. Inventaris Endpoint

Base URL: `https://api.premiumisme.id/api/v1`. Autentikasi: header `x-api-key`.

| Endpoint | Fungsi | Status bukti |
| --- | --- | --- |
| `GET /ping` | Tes koneksi | Hanya dokumentasi |
| `GET /products` | Katalog dan stok | **Respons nyata diterima** |
| `GET /products/{id}` | Detail satu produk | Hanya dokumentasi; dokumentasi sendiri tidak konsisten dengan daftar |
| `GET /balance` | Saldo akun | Hanya dokumentasi |
| `POST /topup` | Top-up saldo lewat QRIS | Hanya dokumentasi |
| `POST /order` | Beli produk, potong saldo | **Respons nyata diterima untuk 1 kasus sukses** |
| `GET /orders` | 50 transaksi terakhir | Hanya dokumentasi |
| `GET /orders/{id}` | Detail satu transaksi | Hanya dokumentasi |

Kode error menurut dokumentasi (bentuk badan: `{"success": false, "error": "..."}`): 400 parameter tidak valid, 401 key salah atau nonaktif, 402 saldo tidak cukup, 403 akun diblokir, 404 produk/pesanan tidak ditemukan, 409 stok habis, 429 rate limit, 500 kesalahan server, 502 gateway pembayaran gagal. Batas laju: 1000 request per detik per key, dan 20 order+topup per menit per key. Semua 429 menyertakan header `Retry-After`.

## 4. Model Internal dan Pemetaan

| Model internal | Sumber | Catatan |
| --- | --- | --- |
| `supplier_product.external_id` | `id` | String 24 karakter heksadesimal pada sampel |
| `supplier_product.name_raw` | `nama` | Disimpan apa adanya |
| `supplier_product.description_raw` | `deskripsi` | Hanya referensi admin (D-21) |
| `supplier_variation.name_raw` | `variasi[].nama` | **Kunci pemetaan, byte per byte** (D-12) |
| `supplier_variation.cost` | `variasi[].harga` | Integer rupiah |
| `supplier_variation.stock_cache` | `variasi[].stok` | Cache, bukan sumber kebenaran |
| tidak disimpan ke pelanggan | `terjual` | D-20 |

Aturan penting: nama variasi memakai pemisah berbeda (`∙`, `•`, `\|`) dan beberapa nama sama di produk berbeda. Karena itu tidak ada normalisasi karakter, tidak ada pencocokan fuzzy, dan nama yang dikirim ke `POST /order` selalu salinan persis dari sinkronisasi terakhir yang tervalidasi.

## 5. Sinkronisasi Katalog

1. Pekerja terjadwal memanggil `GET /products` (default tiap 60 detik, configurable). Satu panggilan sudah memuat seluruh katalog.
2. Respons divalidasi. Jika gagal validasi, sinkronisasi dibatalkan, data terakhir yang baik dipertahankan, dan admin diberi alert (D-11).
3. Perbandingan dengan data lokal: produk atau variasi baru masuk sebagai `DRAFT` (D-22); yang hilang atau berganti nama menjadi `ORPHANED` (D-14); perubahan harga modal dicatat di riwayat dan memicu pengecekan margin (D-19).
4. Data dianggap basi bila sinkronisasi sukses terakhir lebih tua dari batas (default 5 menit). Dalam kondisi basi, checkout otomatis ditutup dan admin diberi alert.
5. Cek kewajaran: stok produk pada sampel nyata sama dengan jumlah stok variasinya. Ketidaksesuaian hanya dicatat sebagai peringatan, tidak menghentikan sinkronisasi.
6. Sinkronisasi tidak pernah mengubah status `BLOCKED`, `HIDDEN`, atau konten buatan admin.

## 6. Saldo dan Top-up

**Saldo tersedia** = saldo supplier terakhir dari `GET /balance` dikurangi total `modal_snapshot` item yang sudah dibayar pelanggan tetapi belum final di sisi supplier (`QUEUED`, `RETRY_WAIT`, `SENDING`, `WAITING_SUPPLIER_BALANCE`, `RECONCILING`). Checkout ditolak bila modal keranjang melebihi saldo tersedia (FR-PAY-01, FR-PAY-02).

- Karena `balance_after` tidak ada pada respons nyata (D-50), sistem memanggil `GET /balance` setelah setiap order selesai dan secara berkala (default 5 menit). Panggilan ini tidak termasuk batas 20 per menit, yang hanya mencakup order dan top-up.
- Ambang peringatan saldo rendah diatur admin dan dikirim lewat WhatsApp atau email.
- **Top-up** dipicu manual dari dashboard admin (D-29). Sistem memanggil `POST /topup` dengan nominal (minimal Rp1.000), menampilkan QR (berlaku 900 detik), dan memantau lewat selisih `GET /balance`. Memantau lewat `GET /orders/{transaction_id}` tidak diandalkan karena belum terverifikasi (U-06).
- Top-up memakai kuota yang sama dengan order (20 per menit), sehingga pembatas laju bersifat bersama.

## 7. Pemenuhan Order

### 7.1 Antrean dan pembatas laju

- Satu pekerja (concurrency 1) memproses item. Pembatas laju bersama untuk order dan top-up berada di bawah batas supplier (default 18 per menit, configurable) sebagai margin keamanan.
- Item dalam satu pesanan dengan variasi yang sama digabung menjadi satu `POST /order` dengan `quantity` total. Batas `quantity` per panggilan belum diketahui (U-25), sehingga dibatasi dengan konfigurasi konservatif.

### 7.2 Urutan satu percobaan (pola outbox)

1. Ambil stok terbaru dan saldo terbaru. Bila stok kurang atau saldo kurang, tidak ada panggilan order.
2. **Sebelum** mengirim, simpan satu baris `supply_attempt` berstatus `SENDING` berisi waktu kirim, saldo sebelum, produk, variasi (nama persis), quantity, dan modal yang diharapkan. Ini dilakukan dalam transaksi database yang di-commit lebih dulu.
3. Kirim `POST /order` sekali dengan batas waktu panjang (default 60 detik, configurable).
4. Simpan **badan respons mentah** terenkripsi sebelum parsing apa pun, lalu parse dan validasi.
5. Perbarui status item dan simpan kredensial dalam satu transaksi database. Panggil `GET /balance`.

### 7.3 Kriteria sukses

Respons dianggap sukses penuh hanya bila HTTP 200, `success` = true, `data.transaction_id` string tidak kosong, `data.accounts` array, jumlah elemen sama dengan `quantity`, dan tiap elemen string tidak kosong. Sukses tetapi jumlah akun tidak sama: data mentah tetap disimpan dan item masuk `NEEDS_REVIEW`.

### 7.4 Penanganan hasil

| Hasil | Tindakan |
| --- | --- |
| Sukses penuh | `DELIVERED`, simpan terenkripsi, perbarui saldo, kirim notifikasi |
| 402 | `WAITING_SUPPLIER_BALANCE`, alert kritis. Lanjut otomatis setelah saldo cukup. Dokumentasi menyatakan saldo tidak berubah |
| 409 | `OUT_OF_STOCK`, antrean review (D-18). Dokumentasi menyatakan saldo dikembalikan |
| 429 | `RETRY_WAIT` mengikuti `Retry-After` (detik atau tanggal HTTP; fallback exponential backoff 5 detik sampai 60 detik) |
| Timeout, 5xx, koneksi putus | **Tanpa kirim ulang.** `RECONCILING` (bagian 8) |
| 400, 404 | `NEEDS_REVIEW`; produk terkait ditandai bermasalah |
| 401, 403 | Hentikan seluruh pemenuhan (circuit breaker), alert kritis |

## 8. Rekonsiliasi Hasil Ambigu

Dipicu saat item berstatus `RECONCILING`. Karena akun Premiumisme khusus website, setiap transaksi di riwayat yang tidak diklaim item lokal adalah anomali.

```mermaid
flowchart TD
    A[Item RECONCILING] --> B[GET /orders]
    B --> C{Skema riwayat valid?}
    C -- Tidak --> R[NEEDS_REVIEW]
    C -- Ya --> D[Cari transaksi belum diklaim: produk, variasi, jumlah, total, rentang waktu]
    D --> E{Jumlah kecocokan}
    E -- Tepat satu --> F[Cocokkan dengan selisih saldo]
    F -- Cocok --> G[Ambil units, simpan terenkripsi, DELIVERED]
    F -- Tidak cocok --> R
    E -- Lebih dari satu --> R
    E -- Nol --> H[Tunggu dan ulangi sampai batas percobaan]
    H --> I{Masih nol dan saldo tidak berubah}
    I -- Ya --> J[Menunggu keputusan admin: kirim ulang atau refund]
    I -- Tidak --> R
```

- Rekonsiliasi pertama dijalankan beberapa menit setelah kejadian, karena `GET /orders` hanya memuat 50 transaksi terakhir.
- Pengiriman ulang otomatis **dimatikan secara default**. Admin memutuskan setelah bukti terkumpul. Opsi pengiriman ulang otomatis hanya boleh diaktifkan setelah perilaku dijelaskan Premiumisme.
- **Risiko yang belum terselesaikan (U-28):** dokumentasi menyatakan akun hanya dikembalikan sekali dan tidak bisa diambil ulang lewat API, tetapi skema riwayat memuat `units`. Bila `units` pada transaksi pembelian ternyata kosong, timeout setelah sukses berarti pelanggan sudah dipotong tetapi kredensial hilang, sehingga hanya bisa dipulihkan lewat Premiumisme. Karena itu batas waktu `POST /order` sengaja panjang dan hal ini wajib dites.
- Waktu pada riwayat berformat `dd/MM/yyyy HH:mm:ss` tanpa zona waktu. Pencocokan memakai zona waktu configurable dan toleransi, dikalibrasi dari tes (U-07).

## 9. Keamanan

- API key di environment variable atau file berizin ketat, tidak di repositori, klien, atau log. Header `x-api-key` disamarkan di semua log.
- Kredensial akun (hasil `accounts`) dienkripsi AES-256-GCM dengan kunci yang terpisah dari database. Tidak pernah muncul di log, notifikasi WhatsApp, atau respons yang di-cache.
- Badan respons mentah `POST /order` ikut dienkripsi dengan kunci yang sama.
- Nama dan deskripsi dari supplier di-escape sebelum ditampilkan.
- Rotasi key: sistem mendukung penggantian key tanpa deploy ulang, dan menghentikan pemenuhan sementara selama penggantian.

## 10. Observabilitas dan Alert

Alert kritis: 401/403, saldo di bawah ambang, skema berubah, sinkronisasi basi, item `NEEDS_REVIEW`, `RECONCILING` lebih lama dari batas, dan transaksi riwayat tak diklaim. Metrik: panjang antrean, latensi `POST /order`, jumlah 429, selisih saldo versus catatan lokal. Setiap log berisi ID korelasi pesanan.

## 11. Tes Verifikasi (Contract Test)

| ID | Tes | Tujuan | Biaya |
| --- | --- | --- | --- |
| T-01 | `GET /ping` | Koneksi dan identitas akun | Gratis |
| T-02 | `GET /products` | Kesesuaian skema adapter | Gratis |
| T-03 | Order 1 akun Account Basic | **Sudah dilakukan** | Rp1.000 |
| T-04 | Order dengan `quantity` 2 pada variasi sama | Panjang `accounts` = 2; total dan saldo | Kecil |
| T-05 | Order satu variasi "5 Akun" (mis. Hotmail 5 Akun), `quantity` 1 | Arti `quantity` dan stok pada paket (U-05) | Rp3.500 |
| T-06 | `GET /orders` dan `GET /orders/{id}` setelah T-03 sampai T-05 | Skema riwayat, `units`, zona waktu, paginasi (U-06, U-07, U-28) | Gratis |
| T-07 | `GET /balance` sebelum dan sesudah order | Selisih saldo dan skema saldo | Gratis |
| T-08 | Order variasi berstok 0 | Bentuk respons 409 dan saldo tidak berubah | Seharusnya gratis |
| T-09 | Order dengan `variation` salah | Bentuk respons 400 atau 404 | Seharusnya gratis |
| T-10 | Top-up nominal minimum dan `GET /orders/{TOPUPAPI-...}` | Respons top-up dan U-06 | Rp1.000 |

Contract test harian menjalankan T-01 dan T-02 dan membandingkan skema; kegagalan memicu alert.

## 12. Belum Terverifikasi

| ID | Item |
| --- | --- |
| U-05 | Arti stok dan `quantity` pada paket "5 Akun" atau "10 pcs" |
| U-06 | Respons riwayat dan detail transaksi; berlakunya `GET /orders/{id}` untuk ID top-up |
| U-07 | Zona waktu field `waktu` |
| U-08 | Format `Retry-After` |
| U-09 | Kebijakan penggantian akun, masa berlaku, dan S&K supplier |
| U-10 | Skema nyata `GET /products/{id}` |
| U-12 | SLA dan uptime Premiumisme |
| U-25 | Batas maksimum `quantity` per `POST /order` |
| U-26 | Apakah `balance_after` kadang muncul pada respons order |
| U-27 | Skema pasti `GET /orders` pada transaksi pembelian dan deposit |
| U-28 | Apakah `units` pada riwayat berisi akun, mengingat dokumentasi menyatakan akun tidak dapat diambil ulang |

Keputusan bisnis U-05: per paket, ditetapkan pemilik pada 2026-12-02
(`docs/decisions/cart.md`). T-05 tetap validasi lapangan opsional saat kunci
live tersedia; U-05 tetap belum terverifikasi terhadap respons supplier.

## 13. Modul yang Dibutuhkan (untuk Master Prompt)

`supplier-adapter`, `catalog-sync`, `balance-monitor`, `fulfillment-queue`, `reconciliation`, `topup-admin`, `credential-vault`, `contract-tests`. Spesifikasi rinci per modul akan menjadi dasar task AI Agent.

## 14. Kriteria Penerimaan

1. Adapter menolak respons dengan field wajib hilang dan mengabaikan field tambahan.
2. Perubahan nama variasi di supplier menjadikan item `ORPHANED` dan tidak bisa dibeli.
3. Simulasi timeout pada `POST /order` tidak menghasilkan panggilan kedua, dan item masuk `RECONCILING`.
4. Setiap `POST /order` memiliki baris `supply_attempt` yang sudah tersimpan sebelum permintaan dikirim.
5. Kredensial tersimpan terenkripsi, dan pencarian pada log serta dump database tidak menemukan teks akun.
6. Setelah tiap order, saldo lokal diperbarui dari `GET /balance`.
7. Checkout ditolak saat saldo tersedia kurang atau data katalog basi.
8. Seluruh tes T-01 sampai T-10 punya hasil terdokumentasi sebelum rilis.

## Supplier live: respons nyata dan sinkronisasi pertama (7 Desember 2026)

Kredensial produksi diuji langsung ke `https://api.premiumisme.id/api/v1`. Hasil:

- `GET /ping` -> 200.
- `GET /balance` -> `{"success":true,"balance":1000}`. Skema sebelumnya hanya menerima angka di dalam `data`, sehingga produksi selalu gagal parse; kini ketiga bentuk diterima (angka, `data` angka, `data.balance`).
- `GET /products` -> 40 produk, 97 variasi, bentuk sama dengan fixture (`id`, `nama`, `deskripsi`, `stok`, `terjual`, `variasi[].nama/harga/stok`).

Sinkronisasi pertama (dua kali berurutan, keduanya `SUCCESS`): 16 variasi baru, 22 variasi jadi `ORPHANED` karena API mengganti nama (mis. `Pro • 1 Bulan` menjadi `Pro ∙ 1 Bulan`, `1 pcs` menjadi `1 Akun`), 9 perubahan harga modal yang otomatis menaikkan/menurunkan harga jual (contoh: CapCut Individual Rp26.500 -> Rp21.900, Prime Video 10 pcs Rp39.700 -> Rp45.500), dan Disney+ tidak lagi ada di API (produk tidak tampil karena tidak punya varian bisa dibeli).

Pemisah nama variasi kini dinormalisasi saat pencocokan (`•`, `∙`, `·`, `|`, spasi) supaya penggantian pemisah dari supplier tidak mengorbankan varian lama; `name_raw` tetap mengikuti nama terbaru dari API. Terbukti: sinkronisasi kedua melaporkan 97 variasi diperbarui tanpa variasi baru ataupun orphan.

Setelah sinkronisasi, `npm run stock-audit` melaporkan selisih stok sumber vs tersimpan = 0 pada dua audit berurutan, 86 varian tayang, 17 di antaranya stok 0 (tetap tayang tapi ditandai "Sementara tidak tersedia"), 4 produk `BLOCKED` tetap terblokir (D-35).

Catatan penting: saldo supplier Rp1.000. Dengan saldo sesempit itu, hampir semua `POST /order` akan membalas 402 `WAITING_BALANCE`, jadi isi saldo sebelum memperbolehkan pembayaran sungguhan.

## Respons order nyata (7 Desember 2026)

`POST /order` dengan `{"product":"<id>","variation":"Canva","quantity":1}` selalu membalas `400 invalid order payload`. Dengan `{"product_id":"<id>","variation":"Canva","quantity":1}` request diterima dan membalas `200` berisi `transaction_id` (`API-<angka panjang>`), `accounts`, `unit_price`, `total`.

Dampak insiden `SPNB-KE7J9S`: pembayaran pelanggan terkonfirmasi (Query QRIS, approval code `AAAAAAEMIR52`), tetapi item masuk `NEEDS_REVIEW` dengan `HTTP 400` dan pesan galat tidak tersimpan. Perbaikan:

- Adapter memakai `product_id`.
- Badan respons galat disimpan terenkripsi di `supply_attempts.response_raw_enc` dan diberi alert `ITEM_NEEDS_REVIEW`.
- Antrean admin punya tombol "Coba lagi" (`retryOrderItem`) untuk mengembalikan item ke `QUEUED` lalu memproses ulang tanpa pesanan baru.
