# SPNB DIGITAL - Analisis Integrasi DOKU QRIS (SNAP Direct API) v0.1

Draft 0.1 | 30 November 2026 | Dasar: dokumentasi resmi DOKU yang dibaca pada tanggal ini (daftar sumber di bagian 9). Dokumen ini melengkapi Decision Log & PRD v0.2 dan menutup sebagian U-01.

## 1. Ringkasan

DOKU menyediakan QRIS dinamis lewat Direct API (SNAP) dengan operasi generate, query, refund, dan cancel. Itu cukup untuk checkout keranjang SPNB DIGITAL dengan satu QR per pesanan. Empat hal masih **belum terverifikasi** dan tidak boleh diasumsikan: format notifikasi QRIS versi SNAP, daftar kode status QRIS, tarif MDR, dan apakah akun Perseorangan mendapat akses Direct API lengkap (Client ID, secret, merchantId, terminalId). Semuanya harus diuji di sandbox sebelum kode checkout dianggap selesai.

## 2. Ketersediaan untuk Akun Perseorangan

- Aktivasi QRIS di DOKU Dashboard memakai KTP untuk merchant perseorangan, dan biasanya selesai 1-2 hari kerja setelah dokumen terverifikasi.
- Mengaktifkan QRIS membuka QRIS dinamis dan statis sekaligus. QRIS dinamis bisa diterima lewat Payment Link, Digital Catalog, DOKU Checkout, atau Direct API.
- Pemilik menyatakan sudah terdaftar dan penjualan akun/langganan digital diizinkan. Pernyataan ini berasal dari pemilik, belum dari dokumen DOKU.
- **Belum terverifikasi (U-17):** apakah akun Perseorangan dapat memakai Direct API SNAP, dan prosedur mendapatkan Client ID, secret key, `merchantId`, `terminalId`, serta pendaftaran public key RSA. Mohon dicek di dashboard.

## 3. Endpoint yang Relevan

Base URL: sandbox `https://api-sandbox.doku.com`, produksi `https://api.doku.com`. Semua pemanggilan dilakukan dari backend.

| Operasi | Method dan path | Dipakai untuk |
| --- | --- | --- |
| Get Token B2B | `POST /authorization/v1/access-token/b2b` | Mengambil access token sebelum transaksi |
| Generate QRIS | `POST /snap-adapter/b2b/v1.0/qr/qr-mpm-generate` | Membuat QR dinamis untuk satu pesanan |
| Query QRIS | `POST /snap-adapter/b2b/v1.0/qr/qr-mpm-query` | Memeriksa status pembayaran |
| Refund QRIS | `POST /snap-adapter/b2b/v1.0/qr/qr-mpm-refund` | Mengembalikan dana pembayaran yang berhasil |
| Cancel QRIS | `POST /snap-adapter/b2b/v1.0/qr/qr-expire` | Menghanguskan QR yang belum dibayar |

Operasi Decode dan Payment QRIS ada di dokumentasi tetapi untuk skenario lain (B2B2C), dan tidak dipakai SPNB DIGITAL.

## 4. Autentikasi dan Header

1. **Token B2B.** Diminta dengan `X-CLIENT-KEY`, `X-TIMESTAMP`, dan `X-SIGNATURE` berupa tanda tangan asimetris SHA256withRSA atas `clientId|X-TIMESTAMP` memakai private key merchant. Body: `grantType` = `client_credentials`. Masa berlaku token 900 detik menurut spesifikasi pihak ketiga dan standar SNAP, tetapi belum terkonfirmasi di halaman resmi DOKU yang dibaca (U-18).
2. **Header transaksi** (generate, query, refund, cancel): `X-PARTNER-ID`, `X-EXTERNAL-ID` (string numerik, harus unik pada hari yang sama), `X-TIMESTAMP` (waktu lokal klien format ISO 8601, mis. `+07:00`), `X-SIGNATURE`, `Authorization: Bearer <token B2B>`, dan `CHANNEL-ID: H2H`.
3. **Signature transaksi** (simetris): HMAC-SHA512 dengan client secret atas string `HTTPMethod:EndpointUrl:AccessToken:lowercase(hex(SHA-256(minify(body)))):TimeStamp`.

## 5. Kontrak Data Penting

**Generate QRIS - request**

| Field | Aturan menurut dokumentasi |
| --- | --- |
| `partnerReferenceNo` | Wajib, maks 64 karakter, ID transaksi dari kita |
| `amount.value` | Wajib, format `^\d{1,16}\.00$`, mis. `10000.00` |
| `amount.currency` | Wajib, `IDR` |
| `merchantId` | Wajib, diberikan DOKU setelah QRIS disetujui |
| `terminalId` | Wajib, alfanumerik 3-16 karakter |
| `validityPeriod` | Opsional, ISO 8601. **Jika tidak dikirim, default 30 hari** |
| `additionalInfo.postalCode` | Wajib, numerik maks 5 digit |
| `additionalInfo.feeType` | Wajib, nilai `1` (tanpa tip) |

**Generate QRIS - response:** `responseCode`, `responseMessage`, `referenceNo` (ID dari DOKU), `partnerReferenceNo`, `qrContent` (string QR yang dirender menjadi gambar), `terminalId`, dan `additionalInfo.validityPeriod`.

**Query QRIS - request:** `originalReferenceNo`, `originalPartnerReferenceNo`, `serviceCode` = `47`, `merchantId`. **Response:** `latestTransactionStatus`, `transactionStatusDesc`, `paidTime`, `amount`, `feeAmount`, dan `additionalInfo` (antara lain `approvalCode`, `issuerName`, `customerName`).

**Refund QRIS - request:** `originalPartnerReferenceNo`, `partnerRefundNo`, `refundAmount`, `reason` (maks 256), `merchantId`, dan `additionalInfo.approvalCode` (wajib). Dokumentasi menyatakan refund via API hanya berlaku untuk penerbit (bank dan e-wallet) tertentu, jadi daftar itu harus dicek sebelum refund diminta.

**Cancel QRIS:** `partnerReferenceNo`, `referenceNo`, `merchantId`, `reason` opsional. Efeknya mengubah waktu kedaluwarsa QR menjadi saat ini sehingga QR tidak bisa dibayar lagi.

**Ketidakjelasan dokumentasi:** deskripsi `originalPartnerReferenceNo` berbeda antara Query ("ID transaksi dari partner") dan Refund ("ID transaksi dari DOKU"). Nilai yang benar diuji di sandbox (U-22).

## 6. Keputusan Rancangan Baru

| ID | Keputusan | Alasan |
| --- | --- | --- |
| D-38 | Integrasi lewat **Direct API SNAP QRIS**, agar halaman bayar sepenuhnya bermerek SPNB DIGITAL. Cadangan bila Direct API tidak tersedia untuk akun: DOKU Checkout (hosted) | Kontrol UI dan alur keranjang |
| D-39 | `partnerReferenceNo` = nomor pembayaran lokal yang unik (maks 64). Simpan `referenceNo`, `qrContent`, dan `validityPeriod` dari DOKU | Pencocokan dan rekonsiliasi |
| D-40 | `validityPeriod` **selalu dikirim**, sama dengan batas bayar pesanan (default 15 menit, configurable) | Default DOKU 30 hari terlalu lama dan membuka risiko bayar terlambat |
| D-41 | Pola **notify-then-verify**: status pembayaran hanya dianggap `PAID` setelah **Query QRIS** dari server mengonfirmasi status sukses dan nominal sama dengan pesanan. Notifikasi DOKU hanya memicu query | Format notifikasi QRIS SNAP belum terverifikasi (U-14); Query terdokumentasi |
| D-42 | Query terjadwal untuk pembayaran yang masih menunggu (jeda awal pendek, lalu bertahap), dengan backoff dan batas laju configurable | Cadangan bila notifikasi tidak datang |
| D-43 | Pesanan kedaluwarsa atau dibatalkan pelanggan memicu **Cancel QRIS**. Pembayaran yang tetap masuk setelahnya masuk antrean review, bukan pemenuhan otomatis | Mencegah pembayaran yatim |
| D-44 | Pemetaan `latestTransactionStatus` dan `responseCode` disimpan sebagai tabel konfigurasi, diisi setelah uji sandbox. Nilai pada contoh notifikasi Direct Debit tidak boleh dipakai untuk QRIS | Daftar status QRIS belum terdokumentasi (U-15) |
| D-45 | Refund otomatis lewat API menjadi fitur opsional fase C untuk penerbit yang didukung; selain itu tetap manual (D-28 diperbarui). Parameter `approvalCode` diambil dari hasil Query | Dokumentasi refund API kini tersedia |
| D-46 | `X-EXTERNAL-ID` dibuat oleh generator numerik monoton yang unik per hari dan disimpan bersama log permintaan | Syarat header |
| D-47 | Token B2B di-cache dan diperbarui sebelum kedaluwarsa dengan satu proses pembaruan pada satu waktu (single-flight) | Menghindari token berulang |
| D-48 | Client secret, private key RSA, dan semua kredensial DOKU hanya di backend (environment/file berizin ketat), tidak pernah di repositori, klien, atau log | Keamanan |
| D-49 | Zona waktu `X-TIMESTAMP` memakai `+07:00`; jam VPS wajib tersinkron (NTP). Pembayaran dibandingkan dalam UTC secara internal | Signature dan kedaluwarsa bergantung pada waktu |

## 7. Alur Pembayaran

```mermaid
sequenceDiagram
    participant C as Pelanggan
    participant W as Web SPNB DIGITAL
    participant B as Backend
    participant D as DOKU
    C->>W: Checkout keranjang
    W->>B: Buat pesanan (harga dihitung server)
    B->>B: Validasi stok, margin, saldo supplier
    B->>D: Generate QRIS (validityPeriod = batas bayar)
    D-->>B: referenceNo + qrContent
    B-->>W: Tampilkan QR dan hitung mundur
    C->>D: Scan dan bayar lewat aplikasi
    D-->>B: Notifikasi (pemicu)
    B->>D: Query QRIS (verifikasi)
    D-->>B: Status dan nominal
    B->>B: PAID, antre pemenuhan ke Premiumisme
    B-->>W: Status pesanan terbarui
    Note over B,D: Jika kedaluwarsa atau dibatalkan, Cancel QRIS
```

## 8. Belum Terverifikasi dan Tes Sandbox

| ID | Item | Cara menutup |
| --- | --- | --- |
| U-14 | Payload dan verifikasi signature notifikasi **QRIS versi SNAP**. Halaman notifikasi SNAP saat ini hanya mencontohkan VA, Direct Debit, dan e-wallet. Satu-satunya halaman Notify QRIS ada di arsip Non-SNAP dengan format berbeda (parameter seperti `WORDS`, `INVOICE`, `TXNSTATUS`, dicoba maksimal 3 kali) | Tangkap notifikasi nyata di sandbox, atau tanya DOKU |
| U-15 | Daftar nilai `latestTransactionStatus` dan `responseCode` QRIS | Uji simulator QRIS sandbox |
| U-16 | Tarif MDR 0,7%: dikonfirmasi pemilik dari akun DOKU-nya sendiri; tidak tercantum di halaman dokumentasi yang dibaca | Kontrak atau dashboard DOKU |
| U-17 | Akses Direct API untuk akun Perseorangan dan kredensialnya | Dashboard DOKU |
| U-18 | Batas laju API DOKU dan masa berlaku token | Dokumentasi atau dukungan DOKU |
| U-19 | Refund parsial, jangka waktu refund, dan daftar penerbit yang didukung saat refund diminta | Sandbox dan dokumentasi |
| U-20 | Perilaku bila QR dibayar setelah dibatalkan atau kedaluwarsa | Sandbox |
| U-21 | Semantik idempotensi `X-EXTERNAL-ID` untuk permintaan yang diulang (halaman Idempotency Request belum dibaca) | Baca halaman tersebut |
| U-22 | Nilai yang benar untuk `originalPartnerReferenceNo` pada Query dan Refund | Sandbox |

**Tes sandbox wajib sebelum rilis (kriteria penerimaan):**

1. Token B2B berhasil diperoleh dan di-cache.
2. Generate QRIS menghasilkan `qrContent` yang bisa dipindai di simulator.
3. Pembayaran simulator mengubah hasil Query menjadi sukses dengan nominal yang sama.
4. Notifikasi diterima, diverifikasi, dan diproses idempoten (dikirim dua kali tidak menggandakan pemenuhan).
5. Cancel QRIS membuat QR tidak bisa dibayar.
6. Nominal tidak cocok atau pembayaran terlambat masuk antrean review.
7. Refund diuji bila simulator mendukungnya.

### 8.1 Akun DOKU Dipakai Bersama Situs Lain (pembaruan 30 November 2026)

Pemilik mengonfirmasi tarif MDR 0,7%, status terdaftar, dan bahwa akun DOKU yang sama sudah dipakai di situs lain sebagai metode pembayaran. Ini membuat beberapa hal harus dijaga.

| ID | Keputusan | Alasan |
| --- | --- | --- |
| D-51 | Ruang nama terpisah: `partnerReferenceNo` selalu berawalan `SPNB-`; `X-EXTERNAL-ID` memakai generator numerik tersendiri (waktu dalam milidetik ditambah penghitung); `terminalId` khusus SPNB DIGITAL bila DOKU mengizinkan | Menghindari tabrakan ID dengan situs lain dan memudahkan rekonsiliasi |
| D-52 | **Jangan mengubah Notification URL di akun DOKU** yang sudah dipakai situs lain sebelum ada kepastian. Sampai halaman Override Notification URL dibaca dan diuji (U-24), Query QRIS terjadwal (D-42) menjadi mekanisme utama, bukan cadangan | Mengubah URL tingkat akun dapat memutus notifikasi situs lain |
| D-53 | Limit transaksi dan pencairan bersifat milik akun dan dipakai bersama. `batas_penjualan_harian` SPNB diatur pemilik dengan memperhitungkan situs lain. Laporan settlement difilter dengan awalan `SPNB-` agar pendapatan SPNB tidak tercampur | Akuntansi dan batas akun |
| D-54 | Bila situs lain memakai Client ID, secret, dan private key yang sama, kebocoran di satu situs berdampak ke semuanya. Keputusan pemilik (30 November 2026): kredensial yang sama dipakai bersama dan risikonya diterima. Mitigasi: kredensial SPNB hanya ada di environment atau file berizin ketat pada VPS SPNB, tidak masuk repositori maupun log, dan setiap rotasi kredensial harus dikoordinasikan dengan seluruh situs lain. U-23 tidak lagi menghambat pengembangan | Membatasi dampak kebocoran |

**U-23 (baru):** apakah DOKU dapat memberi Client ID, `terminalId`, atau sub-akun terpisah untuk SPNB DIGITAL. **U-24 (baru):** cara kerja Notification URL pada akun bersama, termasuk apakah URL bisa di-override per transaksi (halaman *Override Notification URL* pada dokumentasi DOKU belum dibaca).


## 11. Terverifikasi di produksi (7 Desember 2026)

Kredensial produksi DOKU (client `BRN-0232-…`, merchant `114633`, terminal `A01`) sudah diuji langsung ke `https://api.doku.com`. Tiga kesalahan implementasi ditemukan dan diperbaiki:

1. **String signature memakai URL lengkap, bukan path.** DOKU membalas `401 Unauthorized . Signature Not Match`. Komponen yang benar: `POST:/snap-adapter/b2b/v1.0/...:<token>:<sha256hex(body)>:<timestamp>` dengan **path relatif**. Terbukti: query dengan URL lengkap ditolak, query dengan path lolos (`4005101` untuk referensi yang tidak ada).
2. **`validityPeriod` wajib `YYYY-MM-DDTHH:mm:ss+07:00`.** `toISOString()` (dengan `Z` dan milidetik) ditolak `Invalid Field Format (validityPeriod)`. Adapter kini memakai `snapTimestamp()`.
3. **Pemetaan status QRIS terbalik.** Nilai nyata dari produksi: `00` = Success, `03` = **Pending**, `05` = **Canceled**. Sebelumnya `03` dianggap kedaluwarsa (QR yang baru dibuat langsung ditutup, dan halaman bayar menampilkan "kedaluwarsa" pada polling pertama) sementara `05` dianggap menunggu (QR yang sudah dibatalkan tampak masih bisa dibayar). Selain itu nominal diambil dari `amount.value`, bukan `amountIdr` fiktif, sehingga pemeriksaan nominal D-41 benar-benar berjalan.

Bukti: token B2B OK, generate QRIS OK menghasilkan payload `00020101021226550012COM.DOKU.WWW...` (222 karakter), query sesaat setelah dibuat = `PENDING` (`03`), setelah cancel = `EXPIRED` (`05`). Pesanan uji `SPNB-TCTPUR` (Rp1.600) memakai QR nyata dari akun produksi.

Catatan operasional:

- `npm run doku:check` memeriksa kredensial tanpa membuat QR; `-- --qr 1000` membuat QR nyata lalu langsung membatalkannya.
- Dengan pembayaran live tetapi supplier masih mock, penerimaan uang nyata akan menghasilkan kredensial palsu. Pagar `assertLiveStackIsSafe()` di `modules/orders/service.ts` menolak checkout di produksi pada kondisi itu (override sengaja: `ALLOW_LIVE_PAYMENT_WITH_MOCK_SUPPLIER=1`).
- `DOKU_POSTAL_CODE` dan `DOKU_QRIS_VALIDITY_MINUTES` kini dibaca dari environment (validity juga bisa diatur lewat `app_settings.payment_minutes`).

## 10. Perbaikan dan catatan operasional (7 Desember 2026)

**QR mock tidak bisa di-scan.** Saat `PAYMENT_MODE=mock`, isi QR adalah penanda simulasi `MOCKQRIS:<orderNo>:<nominal>`, bukan payload EMVCo QRIS. Aplikasi bank atau e-wallet mana pun akan menolaknya. Itu disengaja: QR mock hanya untuk menguji alur, dan pelunasan disimulasikan lewat `POST /api/dev/mock-pay` (hanya di luar produksi, hanya saat mode mock).

**QR sandbox DOKU juga belum bisa dibayar dengan aplikasi asli.** Sandbox menghasilkan QRIS yang sah secara format, tetapi pembayarannya disimulasikan di alat sandbox DOKU, bukan oleh e-wallet sungguhan. QR yang bisa dipindai dan dibayar nyata baru ada setelah kredensial produksi aktif (`DOKU_MERCHANT_ID` dan `DOKU_TERMINAL_ID` saat ini kosong).

**Bug: pesanan lunas bisa ditandai kedaluwarsa.** Ditemukan saat audit halaman bayar. Alur lama memeriksa masa bayar lebih dulu, lalu menandai `EXPIRED` tanpa bertanya ke penyedia. Pembeli yang membayar di detik terakhir dan menutup halaman kehilangan pesanan meski uangnya sudah masuk. Perbaikan:

- `queryAndMaybeMarkPaid` sekarang **selalu** melakukan Query QRIS sebelum menyatakan kedaluwarsa (satu query penentu, tanpa batas laju 4 detik).
- `npm run pay:sweep` tidak lagi hanya menyapu yang kedaluwarsa: ia memeriksa setiap pembayaran `PENDING` yang belum ditanya lebih dari 55 detik, lalu menutup yang benar-benar tidak dibayar (Cancel QRIS + `PAYMENT_EXPIRED` + stok dilepas).
- Karena notifikasi DOKU belum terverifikasi (U-14, U-24), sweep ini **wajib** terjadwal tiap menit di produksi; tanpanya status pembayaran yang tab-nya ditutup tidak akan pernah terkonfirmasi.

Bukti uji (7 Desember 2026): pesanan `SPNB-JCKXDU` dibayar lewat mock lalu masa bayarnya dimundurkan 2 menit, sweep menandainya `PAID` dan pesanan menjadi `COMPLETED` (stok 48 menjadi 47 sesuai D-79). Pesanan `SPNB-G5R8NJ` tidak dibayar dan kedaluwarsa, sweep menandainya `PAYMENT_EXPIRED` dan tahanan stok aktifnya dilepas.

## 9. Sumber

Diakses 30 November 2026:

- [DOKU - QRIS (SNAP Direct API)](https://developers.doku.com/accept-payments/direct-api/snap/integration-guide/qris.md)
- [DOKU - Aktivasi dan jenis QRIS](https://docs.doku.com/accept-payments/no-integration-products/qris)
- [DOKU - Indeks dokumentasi](https://developers.doku.com/llms.txt)
- [DOKU - Contoh notifikasi HTTP untuk SNAP](https://developers.doku.com/get-started-with-doku-api/notification/http-notification-sample-for-snap.md)
- [DOKU - Notify QRIS (arsip Non-SNAP)](https://developers.doku.com/archive/non-snap/qris/notify-qris.md)
- [DOKU - Komponen signature SNAP](https://developers.doku.com/get-started-with-doku-api/signature-component/snap.md)
- [DOKU - Embedded Wallet (contoh Get Token B2B)](https://developers.doku.com/wallet-as-a-service/embedded-wallet)
- [Spesifikasi OpenAPI pihak ketiga (API Evangelist), hanya sebagai pembanding](https://raw.githubusercontent.com/api-evangelist/doku/refs/heads/main/openapi/doku-access-token-api-openapi.yml)
