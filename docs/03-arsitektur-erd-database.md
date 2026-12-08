# SPNB DIGITAL - Arsitektur Sistem, ERD, dan Skema Database v0.1

Draft 0.1 | 30 November 2026 | Mengacu pada: Decision Log & PRD v0.2, Analisis Integrasi DOKU QRIS v0.1, Spesifikasi Integrasi Premiumisme v0.1. Dokumen ini adalah desain, bukan kode. Penomoran melanjutkan D-55 dan U-29. Semua keputusan stack tetap mengikuti D-01.

## 1. Tujuan dan Ruang Lingkup

Menetapkan arsitektur teknis yang menjadi acuan AI Agent: komponen, batas tanggung jawab, model data, alur transaksi, antrean, keamanan, dan deployment di VPS. Dokumen UI/UX dan Master Prompt akan mengacu ke sini.

## 2. Keputusan Arsitektur

| ID | Keputusan | Alasan |
| --- | --- | --- |
| D-55 | **Modular monolith**, satu repositori, dua proses: `web` (Next.js) dan `worker` (Node.js) | Satu VPS, tim kecil; batas modul tetap tegas tanpa beban layanan terpisah |
| D-56 | Antrean pekerjaan berbasis **PostgreSQL** (pustaka seperti pg-boss atau tabel outbox sendiri), tanpa Redis di MVP | Transaksional dengan data pesanan; concurrency 1 mudah dijamin; satu komponen lebih sedikit. Throughput cukup karena batas supplier 20 order per menit |
| D-57 | Uang disimpan sebagai **integer rupiah**; waktu `timestamptz` UTC (D-32) | Tanpa galat pembulatan |
| D-58 | Primary key internal UUID; pesanan punya `order_no` publik acak dan tidak berurutan | Mencegah penebakan ID (IDOR) |
| D-59 | Deployment **Docker Compose** di VPS: reverse proxy (Caddy atau Nginx) dengan TLS otomatis, `web`, `worker`, `postgres` | Rekomendasi; boleh diganti systemd bila pemilik lebih nyaman |
| D-60 | Adapter supplier memiliki implementasi **mock** untuk pengembangan, staging, dan tes otomatis. DOKU memakai sandbox DOKU | Premiumisme tidak diketahui punya sandbox; pengujian tidak boleh membeli stok sungguhan |
| D-61 | Gambar produk disimpan di volume VPS, disajikan lewat aplikasi dengan validasi tipe dan ukuran, ikut backup | Sederhana untuk MVP; dapat dipindah ke object storage nanti |
| D-62 | Autentikasi memakai pustaka yang mapan. **Better Auth dipilih** dan disetujui pemilik pada 2026-12-01 (lihat `docs/decisions/auth.md`), dengan syarat: sesi di database yang dapat dicabut, Google OIDC, email+password argon2id, verifikasi email, penautan akun aman | Menghindari autentikasi buatan sendiri |
| D-63 | Keranjang menggabungkan baris dengan varian yang sama, sehingga item pesanan unik per `(order, variant)` | Menyederhanakan satu `POST /order` per item |
| D-64 | Database menjamin **paling banyak satu percobaan pemenuhan terbuka per item** lewat unique partial index | Pertahanan terakhir terhadap order ganda |
| D-65 | Memerlukan penyedia email transaksional (verifikasi email dan reset password) | Persyaratan D-03, lihat U-29 |

Catatan konsistensi: status item pesanan mendapat nilai awal `AWAITING_PAYMENT` sebelum pembayaran. Setelah `PAID` item berpindah ke `QUEUED`, sesuai diagram di PRD.

## 3. Gambaran Komponen

```mermaid
flowchart LR
    U[Pelanggan dan Admin] --> P[Reverse proxy TLS]
    P --> W[web: Next.js]
    W --> DB[(PostgreSQL)]
    WK[worker: Node.js] --> DB
    W --> DK[DOKU QRIS API]
    WK --> DK
    WK --> PM[Premiumisme API]
    WK --> WA[Penyedia WhatsApp]
    WK --> EM[Penyedia email]
    W --> EM
    DK -. notifikasi, tidak diandalkan .-> W
    W --> V[(Volume gambar)]
```

**Pembagian tugas.** `web` melayani halaman, API internal, pembuatan QR DOKU (pengguna menunggu), dan penerimaan notifikasi. `worker` menjalankan semua pekerjaan terjadwal dan antrean yang berinteraksi dengan Premiumisme, WhatsApp, dan email. Keduanya memakai paket kode bersama (adapter, model, validasi) tetapi hanya `worker` yang boleh memanggil Premiumisme.

## 4. Modul

| Modul | Tanggung jawab | Proses |
| --- | --- | --- |
| `auth` | Registrasi, login, sesi, verifikasi email, reset password, RBAC | web |
| `catalog` | Produk, varian, kategori, media, visibilitas, checklist publikasi | web |
| `pricing` | Rumus harga, aturan markup, pengecekan margin | web, worker |
| `cart` | Keranjang per pengguna, validasi ulang | web |
| `checkout` | Pembuatan pesanan, penguncian harga, cek stok dan saldo | web |
| `payment-doku` | Adapter DOKU: token, generate, query, cancel, refund | web, worker |
| `supplier-adapter` | Adapter Premiumisme dan implementasi mock | worker |
| `catalog-sync` | Sinkronisasi katalog supplier | worker |
| `balance-monitor` | Saldo supplier, saldo tersedia, alert, top-up admin | worker |
| `fulfillment` | Antrean order ke supplier, percobaan, hasil | worker |
| `reconciliation` | Pencocokan hasil ambigu | worker |
| `credential-vault` | Enkripsi dan dekripsi kredensial, rotasi kunci | web, worker |
| `orders` | Halaman pesanan, tampilan kredensial, status | web |
| `warranty-refund` | Klaim garansi, refund | web |
| `notifications` | Antrean WhatsApp dan email, templat | worker |
| `admin` | Panel admin, pengaturan, audit log, laporan | web |
| `observability` | Log terstruktur, health check, alert | keduanya |

Struktur repositori yang disarankan: `src/modules/<nama modul>` (domain, layanan, repositori, validasi), `src/app` (rute Next.js), `src/worker` (pendaftaran job), `src/lib` (utilitas bersama), `prisma/` (skema dan migrasi), `tests/` (unit, integrasi, kontrak), `docs/` (dokumen proyek). Aturan: rute dan komponen UI tidak boleh mengakses Prisma langsung; semua lewat layanan modul.

## 5. Model Data

### 5.1 ERD

```mermaid
erDiagram
    users ||--o{ accounts : memiliki
    users ||--o{ sessions : memiliki
    users ||--o{ two_factor : memiliki
    users ||--o{ carts : memiliki
    carts ||--o{ cart_items : berisi
    cart_items }o--|| product_variants : merujuk
    categories ||--o{ products : mengelompokkan
    products ||--o{ product_variants : memiliki
    products ||--o{ product_media : memiliki
    product_variants |o--|| supplier_variations : dipetakan_ke
    supplier_products ||--o{ supplier_variations : memiliki
    users ||--o{ orders : membuat
    orders ||--o{ order_items : berisi
    order_items }o--|| product_variants : merujuk
    orders ||--o{ payments : dibayar_lewat
    payments ||--o{ payment_events : mencatat
    order_items ||--o{ supply_attempts : dipenuhi_lewat
    order_items ||--o{ delivered_credentials : menghasilkan
    order_items ||--o{ warranty_claims : diklaim
    orders ||--o{ refunds : dikembalikan
    orders ||--o{ order_events : mencatat
    users ||--o{ notifications : menerima
    users ||--o{ audit_logs : melakukan
```

### 5.2 Konvensi

Semua tabel memiliki `id` (UUID), `created_at`, dan `updated_at` (`timestamptz`) kecuali dinyatakan lain. Tabel plugin Better Auth `two_factor` dan `rate_limit` mengikuti skema kanonis dan tidak memiliki timestamp. Uang berupa integer rupiah. Enum diimplementasikan sebagai enum database. Penghapusan data transaksi dilarang (tanpa hard delete); gunakan status.

### 5.3 Tabel Identitas dan Akses

Skema mengikuti tabel kanonis Better Auth. Perubahan dari rancangan awal disetujui pemilik pada 2026-12-01 dan dicatat di `docs/decisions/auth.md`.

| Tabel | Kolom penting | Constraint dan indeks |
| --- | --- | --- |
| `users` | `email`, `email_verified` (boolean), `image`, `name`, `phone_e164`, `wa_opt_in`, `role` (CUSTOMER, STAFF, OWNER), `status` (ACTIVE, SUSPENDED), `two_factor_enabled` | unik `email`; unik `lower(email)`; `phone_e164` terindeks |
| `accounts` | `user_id`, `provider_id`, `account_id`, `password` (argon2id, null untuk OAuth), token OAuth, `scope`, masa berlaku token | unik `(provider_id, account_id)`; `user_id` terindeks; hapus user = cascade |
| `sessions` | `user_id`, `token` (nilai cookie, belum di-hash), `expires_at`, `ip`, `user_agent` | unik `token`; `user_id` terindeks; hapus user = cascade |
| `verifications` | `identifier`, `value`, `expires_at` | `identifier` terindeks |
| `two_factor` | `secret`, `backup_codes`, `user_id`, `verified`, `failed_verification_count`, `locked_until` | `secret` dan `user_id` terindeks; hapus user = cascade |
| `rate_limit` | `key`, `count`, `last_request` | unik `key` |
| `login_attempts` | `email_hash` (HMAC), `failed_count`, `first_failed_at`, `locked_until` | unik `email_hash` |

### 5.4 Tabel Katalog dan Harga

| Tabel | Kolom penting | Constraint dan indeks |
| --- | --- | --- |
| `supplier_products` | `external_id`, `name_raw`, `description_raw`, `stock_cache`, `sold_raw` (internal), `last_seen_at`, `sync_status` (ACTIVE, MISSING) | unik `external_id` |
| `supplier_variations` | `supplier_product_id`, `name_raw`, `cost`, `stock_cache`, `last_seen_at`, `sync_status` (ACTIVE, ORPHANED) | unik `(supplier_product_id, name_raw)` |
| `categories` | `name`, `slug`, `sort`, `default_markup_mode` (PERCENT, FIXED), `default_markup_value` | unik `slug` |
| `products` | `category_id`, `title`, `slug`, `summary`, `description`, `usage_guide`, `warranty_text`, `warranty_days` (nullable), `delivery_type`, `status` (DRAFT, PUBLISHED, HIDDEN, BLOCKED), `blocked_reason`, `sort` | unik `slug`; indeks `status` |
| `product_variants` | `product_id`, `supplier_variation_id`, `display_name`, `duration_label`, `markup_override_mode`, `markup_override_value`, `sell_price`, `price_check` (OK, BELOW\_MARGIN), `status` (DRAFT, PUBLISHED, HIDDEN, BLOCKED, ORPHANED), `max_qty_per_order` | unik `supplier_variation_id`; indeks `(product_id, status)` |
| `product_media` | `product_id`, `file_path`, `mime`, `size`, `alt`, `sort` | indeks `product_id` |
| `supplier_cost_history` | `supplier_variation_id`, `cost`, `observed_at` | indeks `(supplier_variation_id, observed_at)` |
| `app_settings` | `key`, `value` (jsonb), `updated_by` | unik `key`. Memuat `fee_rate`, `margin_min`, `rounding_step`, ambang stok, interval sinkronisasi, masa bayar, batas basi katalog, `batas_penjualan_harian`, zona waktu tampilan |

### 5.5 Tabel Keranjang, Pesanan, dan Pembayaran

| Tabel | Kolom penting | Constraint dan indeks |
| --- | --- | --- |
| `carts` | `user_id`, `status` (ACTIVE, CHECKED\_OUT) | satu `ACTIVE` per pengguna (partial unique) |
| `cart_items` | `cart_id`, `variant_id`, `quantity`, `unit_price_snapshot` | unik `(cart_id, variant_id)`; `quantity > 0` |
| `orders` | `order_no`, `user_id`, `status`, `subtotal`, `total`, `fee_rate_snapshot`, `fee_estimate`, `payment_expires_at`, `paid_at`, `completed_at`, `customer_note` | unik `order_no`; indeks `(user_id, created_at)`, `status` |
| `order_items` | `order_id`, `variant_id`, `origin` (PURCHASE, REPLACEMENT), `replaces_item_id`, `title_snapshot`, `variant_snapshot`, `supplier_product_id_snapshot`, `supplier_variation_name_snapshot`, `quantity`, `unit_price`, `cost_snapshot`, `line_total`, `status` (AWAITING\_PAYMENT, QUEUED, SENDING, RETRY\_WAIT, WAITING\_SUPPLIER\_BALANCE, OUT\_OF\_STOCK, RECONCILING, NEEDS\_REVIEW, MANUAL\_PENDING, DELIVERED, REFUND\_PENDING, REFUNDED), `delivered_at`, `warranty_expires_at` | unik `(order_id, variant_id)` untuk `PURCHASE`; indeks `status` |
| `payments` | `order_id`, `provider` (DOKU\_QRIS), `partner_reference_no`, `doku_reference_no`, `amount`, `status` (CREATED, PENDING, PAID, EXPIRED, CANCELLED, FAILED, MISMATCH), `qr_content`, `expires_at`, `paid_at`, `fee_amount`, `issuer_name`, `approval_code_enc`, `last_query_at`, `last_query_raw` (jsonb) | unik `partner_reference_no` (berawalan `SPNB-`); unik `doku_reference_no` bila ada |
| `payment_events` | `payment_id`, `source` (NOTIFY, QUERY, ADMIN), `event_key`, `payload` (jsonb), `processed_at` | unik `(source, event_key)` untuk pemrosesan idempoten |
| `order_events` | `order_id`, `order_item_id`, `type`, `from_status`, `to_status`, `actor_type` (SYSTEM, CUSTOMER, ADMIN), `actor_id`, `note` | indeks `(order_id, created_at)`; hanya tambah, tidak diubah |

Snapshot di `order_items` memastikan harga, modal, nama tampilan, dan nama supplier persis pada saat checkout tidak berubah walau katalog berubah. `cart_items.unit_price_snapshot` hanya acuan tampilan FR-CART-04: selisih dengan harga jual saat halaman dimuat menampilkan peringatan dan wajib disetujui pelanggan; checkout tetap menghitung ulang harga dan tidak memakai snapshot ini sebagai harga final.

### 5.6 Tabel Pemenuhan dan Kredensial

| Tabel | Kolom penting | Constraint dan indeks |
| --- | --- | --- |
| `supply_attempts` | `order_item_id`, `status` (SENDING, SUCCEEDED, NOT\_PROCESSED, AMBIGUOUS, ABANDONED), `balance_before`, `sent_at`, `quantity`, `variation_name_sent`, `http_status`, `supplier_error`, `supplier_transaction_id`, `response_raw_enc`, `resolved_by`, `resolved_at` | **unique partial index** `order_item_id` bila `status` IN (SENDING, AMBIGUOUS), sesuai D-64; indeks `supplier_transaction_id` |
| `delivered_credentials` | `order_item_id`, `supply_attempt_id`, `position`, `ciphertext`, `nonce`, `key_id`, `revealed_count`, `last_revealed_at` | unik `(order_item_id, position)` |
| `supplier_balance_snapshots` | `balance`, `source` (POLL, POST\_ORDER, MANUAL), `observed_at` | indeks `observed_at` |
| `supplier_topups` | `supplier_transaction_id`, `amount`, `status` (CREATED, PAID, EXPIRED), `qr_string_enc`, `balance_before`, `created_by` | unik `supplier_transaction_id` |
| `sync_runs` | `type`, `started_at`, `finished_at`, `status`, `summary` (jsonb) | indeks `(type, started_at)` |
| `stock_credentials` | `variant_id`, `position`, `ciphertext`, `nonce`, `key_id`, `status` (AVAILABLE, RESERVED, DELIVERED), `delivered_credential_id`, `delivered_at` | indeks `(variant_id, status)`; unik `delivered_credential_id` (D-88) |

`supply_attempts` ditulis dan di-commit **sebelum** `POST /order` dikirim (pola outbox, sesuai dokumen Premiumisme bagian 7.2). `delivered_credentials` hanya diisi dari hasil yang sukses divalidasi atau hasil rekonsiliasi.

`stock_credentials` (D-88) menyimpan akun yang diunggah admin untuk produk milik pemilik dengan pengiriman otomatis. Saat pesanan dibayar, pemenuhan mengklaim akun tersedia satu per satu dengan update bersyarat (`AVAILABLE` → `RESERVED`) agar dua pesanan bersamaan tidak merebut akun yang sama, lalu menandainya `DELIVERED` dan menautkan `delivered_credentials`. Stok varian (`manual_stock`) mengikuti jumlah akun tersedia, sehingga tahanan stok (D-79) dan batas checkout tetap benar. Saldo supplier hanya dipakai untuk item yang benar-benar dipesan ke supplier; produk manual maupun stok akun tidak menghalangi checkout saat saldo nol.

### 5.7 Tabel Pasca-Penjualan, Notifikasi, dan Audit

| Tabel | Kolom penting | Constraint dan indeks |
| --- | --- | --- |
| `warranty_claims` | `order_item_id`, `user_id`, `reason`, `evidence_paths`, `status` (OPEN, APPROVED\_REPLACEMENT, APPROVED\_REFUND, REJECTED, CLOSED), `admin_note`, `decided_by`, `decided_at` | indeks `(order_item_id)`, `status` |
| `refunds` | `order_id`, `order_item_id`, `payment_id`, `amount`, `method` (MANUAL, DOKU\_API), `status` (REFUND\_PENDING, REFUNDED, REFUND\_REJECTED), `partner_refund_no`, `proof_note`, `requested_by`, `processed_by` | unik `partner_refund_no` bila ada |
| `notifications` | `user_id`, `channel` (WHATSAPP, EMAIL), `template`, `payload`, `status` (QUEUED, SENT, FAILED, SKIPPED), `attempts`, `provider_message_id`, `error` | indeks `status`; tidak boleh memuat kredensial |
| `alerts` | `severity`, `type`, `message`, `acknowledged_by`, `acknowledged_at`, `dedupe_key` | indeks `(severity, created_at)` |
| `audit_logs` | `actor_id`, `action`, `entity_type`, `entity_id`, `before` (jsonb), `after` (jsonb), `ip`, `created_at` | hanya tambah; pencabutan hak UPDATE dan DELETE untuk pengguna aplikasi |

## 6. Aturan Konsistensi dan Transaksi

1. **Notify-then-verify (D-41).** Perubahan `payments.status` menjadi `PAID` hanya terjadi di satu fungsi layanan yang dipanggil setelah Query QRIS sukses dan nominal cocok. Fungsi itu berjalan dalam transaksi database yang sekaligus mengubah `orders.status` ke `PAID`, `order_items.status` ke `QUEUED`, menulis `order_events`, dan mengantre pekerjaan pemenuhan.
2. **Pemrosesan idempoten.** Notifikasi dan hasil query disimpan di `payment_events` dengan unique `(source, event_key)`. Duplikat tidak memicu efek ganda.
3. **Penguncian.** Pekerja mengambil item dengan `SELECT ... FOR UPDATE SKIP LOCKED`. Perubahan status memakai pembaruan bersyarat pada status asal (compare-and-set) dan menolak transisi yang tidak ada di state machine.
4. **Pemenuhan.** Urutan: cek stok dan saldo, tulis `supply_attempt` `SENDING` (commit), panggil supplier, simpan respons mentah terenkripsi, lalu dalam satu transaksi perbarui item, tulis `delivered_credentials`, dan perbarui saldo lokal.
5. **Saldo tersedia.** Dihitung dari snapshot saldo terbaru dikurangi jumlah `cost_snapshot x quantity` item berstatus QUEUED, RETRY\_WAIT, SENDING, WAITING\_SUPPLIER\_BALANCE, atau RECONCILING.
6. **Kedaluwarsa.** Pekerja menyapu pembayaran yang lewat `expires_at`, memanggil Cancel QRIS, lalu mengubah status menjadi `EXPIRED`. Pembayaran yang masuk sesudahnya menjadi `MISMATCH` dan masuk antrean review.
7. **Harga dan stok.** Harga di server selalu dihitung ulang dari `product_variants.sell_price`. Nilai dari klien tidak pernah dipercaya.

## 7. Antrean dan Pekerjaan Terjadwal

| Pekerjaan | Jadwal atau pemicu | Concurrency | Catatan |
| --- | --- | --- | --- |
| `catalog_sync` | Tiap 60 detik (configurable) | 1 | Gagal validasi: pertahankan data lama, alert |
| `balance_poll` | Tiap 5 menit dan setelah tiap order | 1 | Memakai `GET /balance` |
| `payment_poll` | Untuk pembayaran PENDING; jeda awal pendek lalu bertahap | Terbatas | Mekanisme utama status bayar (D-52) |
| `fulfillment` | Pemicu setelah `PAID` dan pada `RETRY_WAIT` | **1** | Pembatas laju bersama, default 18 per menit |
| `reconciliation` | Beberapa menit setelah `RECONCILING`, dengan ulang terbatas | 1 | Sesuai dokumen Premiumisme bagian 8 |
| `payment_expiry` | Tiap menit | 1 | Cancel QRIS lalu `EXPIRED` |
| `price_recheck` | Setelah sinkronisasi atau perubahan aturan | 1 | Menandai `BELOW_MARGIN` |
| `notifications` | Pemicu dan retry terbatas | Terbatas | Kegagalan tidak menggagalkan pesanan |
| `contract_tests` | Harian | 1 | Menjalankan T-01 dan T-02 |
| `maintenance` | Harian | 1 | Pembersihan token kedaluwarsa dan sesi basi |

Semua pekerjaan idempoten dan aman dijalankan ulang setelah proses `worker` restart.

## 8. Arsitektur Keamanan

**Jaringan.** Hanya port 80 dan 443 terbuka ke publik. PostgreSQL hanya dapat diakses dari jaringan internal Compose. SSH dengan kunci, tanpa login password, dengan firewall.

**Rahasia.** Seluruh rahasia di file environment berizin ketat di luar repositori. Nama variabel (nilai tidak boleh masuk dokumen atau repositori): `DATABASE_URL`, `APP_BASE_URL` (`https://store.spnbdigital.id`), `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `PREMIUMISME_BASE_URL`, `PREMIUMISME_API_KEY`, `DOKU_BASE_URL`, `DOKU_CLIENT_ID`, `DOKU_SECRET_KEY`, `DOKU_PRIVATE_KEY_PATH`, `DOKU_MERCHANT_ID`, `DOKU_TERMINAL_ID`, `CREDENTIAL_KEYS` (daftar `key_id:kunci`), `WA_PROVIDER`, `WA_API_TOKEN`, `EMAIL_*`.

**Credential vault.** Kredensial akun dan respons mentah dienkripsi AES-256-GCM dengan nonce unik per catatan dan `key_id`. Kunci aktif dan kunci lama dipegang bersama agar rotasi tidak merusak data lama. Kunci dicadangkan terpisah dari backup database, karena kehilangan kunci berarti kehilangan seluruh kredensial.

**Aplikasi.** Cookie sesi `HttpOnly`, `Secure`, `SameSite=Lax`; perlindungan CSRF; header HSTS, CSP, `X-Content-Type-Options`, dan `Referrer-Policy`. Rate limiting login diterapkan 5 percobaan per 15 menit per IP (Better Auth) dan penguncian 15 menit per akun setelah 5 kegagalan (`login_attempts`). Checkout 10 per menit per pengguna dan endpoint notifikasi dibatasi per IP masih rancangan sampai modulnya dibangun. Validasi input dengan skema di setiap batas sistem. Halaman yang memuat kredensial memakai `Cache-Control: no-store`.

**RBAC.**

| Kemampuan | CUSTOMER | STAFF | OWNER |
| --- | --- | --- | --- |
| Belanja dan lihat pesanan sendiri | Ya | Ya | Ya |
| Kelola katalog, harga, visibilitas | Tidak | Ya | Ya |
| Proses antrean review, klaim, refund | Tidak | Ya | Ya |
| Lihat kredensial pelanggan (tercatat audit) | Pemilik pesanan | Ya, dengan alasan | Ya, dengan alasan |
| Membuka status `BLOCKED` | Tidak | Tidak | Ya |
| Pengaturan sistem, pengguna admin, top-up supplier | Tidak | Tidak | Ya |

Admin wajib TOTP (D-31). Kepemilikan dicek di layanan (bukan hanya di UI) untuk setiap akses pesanan dan kredensial.

**Privasi dan log.** Log terstruktur dengan ID korelasi per pesanan dan **redaksi otomatis** untuk `x-api-key`, token, kata sandi, dan isi kredensial. Data pribadi minimal (nama, email, nomor WhatsApp).

## 9. Deployment

- **Lingkungan:** `development` (supplier mock, DOKU sandbox), `staging` (opsional, mock dan sandbox), `production` (Premiumisme dan DOKU produksi).
- **Layanan Compose:** proxy, `web`, `worker`, `postgres`, dan volume untuk data dan gambar.
- **Domain dan TLS:** `store.spnbdigital.id`, sertifikat otomatis, pengalihan HTTP ke HTTPS.
- **Migrasi:** Prisma Migrate dijalankan sebagai langkah deployment yang terpisah dan dapat diulang; migrasi destruktif perlu persetujuan.
- **Backup:** dump PostgreSQL harian dengan salinan di luar VPS, retensi 14 hari (usulan), uji pemulihan berkala. Kunci kredensial dicadangkan terpisah.
- **Monitoring:** endpoint `/healthz` (aplikasi dan koneksi database) dan `/readyz`, pemeriksaan uptime eksternal, alert untuk antrean macet, disk, dan kegagalan backup. Jam server tersinkron NTP karena signature DOKU bergantung pada waktu.
- **Pembaruan tanpa kehilangan pesanan:** `worker` menyelesaikan pekerjaan berjalan sebelum berhenti, dan pekerjaan yang terputus dilanjutkan dari status database.

## 10. Item Terbuka

| ID | Item | Dampak |
| --- | --- | --- |
| U-29 | Penyedia email transaksional untuk verifikasi dan reset password belum dipilih | Syarat D-03 dan FR-AUTH-02 |
| U-30 | Spesifikasi VPS (CPU, RAM, disk, OS) belum diketahui | Ukuran Compose, retensi backup, volume gambar |
| U-11 | ~~Penyedia WhatsApp belum dipilih~~ **Selesai 6 Des 2026**: gateway WhatsApp dibuat sendiri, dikhususkan SPNB DIGITAL (lihat `docs/decisions/whatsapp.md` dan `docs/05-gateway-whatsapp.md`) | Adapter notifikasi sudah ada; tinggal isi `WA_BASE_URL`/`WA_API_TOKEN` |
| U-14 s.d. U-22, U-24 | Verifikasi DOKU di sandbox | Detail integrasi pembayaran |
| U-05 s.d. U-10, U-25 s.d. U-28 | Verifikasi Premiumisme lewat tes T-01 s.d. T-10 | Detail pemenuhan dan rekonsiliasi |

## 11. Kriteria Penerimaan Arsitektur

1. Skema database menolak pelanggaran unik berikut: dua percobaan terbuka untuk satu item, `partner_reference_no` ganda, `event_key` ganda, dan item ganda per varian dalam satu pesanan.
2. Seluruh perubahan status pesanan dan item tercatat di `order_events` dan hanya lewat transisi yang diizinkan.
3. Memulai ulang `worker` di tengah pemenuhan tidak menghasilkan order ganda dan tidak menghilangkan item.
4. Tidak ada kode di luar `supplier-adapter` yang memanggil Premiumisme.
5. Kredensial pelanggan tidak ditemukan dalam bentuk teks biasa di database, log, backup, maupun notifikasi.
6. Seluruh rahasia hanya ada di environment; pemindaian repositori tidak menemukan rahasia.
7. Lingkungan development dapat menjalankan alur lengkap checkout sampai pengiriman memakai mock supplier dan sandbox DOKU tanpa biaya.
8. Pemulihan dari backup ke server baru berhasil diuji sebelum rilis.

## 12. Dokumen Berikutnya

UI/UX (sitemap, design system, wireframe, spesifikasi komponen), lalu Master Prompt dan task bertahap untuk AI Agent, termasuk instruksi pengujian dan deployment.
