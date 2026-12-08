# Deploy SPNB STORE ke VPS

Repositori ini adalah **unit VPS**: toko Next.js (`store.spnbdigital.id`), gateway
WhatsApp, PostgreSQL, pekerja terjadwal, dan reverse proxy HTTPS.

**Tidak ada di sini:** halaman utama (`spnbdigital.id`) dan halaman SNK
(`snk.spnbdigital.id`). Keduanya statis di cPanel, dengan repo terpisah.

```
vps/
  store/        aplikasi toko Next.js 16 + Prisma
  wa-gateway/   gateway WhatsApp (Baileys)
  deploy/       docker compose, Caddyfile, contoh env, skrip cadangan
  fixtures/     data contoh supplier (mode mock)
  docs/         arsitektur, ERD, keputusan, integrasi
  snk-products.json   salinan data SNK untuk skrip aktivasi konten
```

## 1. Prasyarat

- VPS Ubuntu 22.04 atau 24.04, minimal **2 vCPU / 4 GB RAM / 40 GB disk**
  (build Next.js butuh memori; 2 GB bisa dengan swap 2 GB).
- Docker Engine + plugin compose:

```bash
curl -fsSL https://get.docker.com | sh
docker compose version
```

- **DNS dipecah dua tujuan:**

| Host | A record ke |
| --- | --- |
| `store.spnbdigital.id` | **IP VPS ini** |
| `spnbdigital.id`, `www.spnbdigital.id`, `snk.spnbdigital.id` | **IP cPanel** (bukan VPS) |

Caddy di VPS hanya menerbitkan sertifikat untuk `store`. Domain lain tidak boleh
mengarah ke VPS ini, jika tidak Caddy akan mencoba menerbitkan sertifikat untuk
domain yang dilayani cPanel.

## 2. Clone repositori

```bash
git clone https://github.com/andi-spnb/spnb-store.git /srv/spnb-store
cd /srv/spnb-store
```

## 3. Siapkan berkas rahasia

Berkas `.env`, `store.env`, `gateway.env`, dan folder `certs/` **tidak ada di repo**
dan tidak boleh di-commit.

```bash
cd /srv/spnb-store/deploy
cp .env.example .env
cp store.env.example store.env
cp gateway.env.example gateway.env
```

Isi nilainya:

| Berkas | Variabel wajib |
| --- | --- |
| `deploy/.env` | `POSTGRES_PASSWORD` (kuat), `STORE_DOMAIN` |
| `deploy/store.env` | `DATABASE_URL` (samakan password), `BETTER_AUTH_SECRET` (acak 32+ karakter), `PREMIUMISME_API_KEY`, `DOKU_*`, `CREDENTIAL_KEYS`, `WA_API_TOKEN`, `RESEND_API_KEY` |
| `deploy/gateway.env` | `WA_API_TOKEN` (harus **sama** dengan `store.env`) |

Membuat nilai acak:

```bash
openssl rand -base64 48   # BETTER_AUTH_SECRET
openssl rand -base64 24   # WA_API_TOKEN
openssl rand -base64 32   # satu kunci vault (format keyId:kunciBase64)
```

- **Kunci DOKU**: salin `doku_private_key.pem` (dan `doku_public_key.pem`) ke
  `/srv/spnb-store/certs/`. Compose memasangnya read-only di `/app/certs`.
- **RESEND**: domain `spnbdigital.id` sudah diverifikasi; `EMAIL_FROM` memakai
  `noreply@spnbdigital.id`.
- **CREDENTIAL_KEYS**: simpan salinan terpisah dari server. Kunci hilang berarti
  seluruh kredensial pelanggan hilang.

## 4. Build dan jalankan

```bash
cd /srv/spnb-store/deploy
docker compose --env-file .env up -d --build
docker compose ps
```

Build toko tidak memerlukan database (semua halaman dirender per permintaan),
jadi urutan aman. Tunggu sampai `db` **healthy** dan `store`, `jobs`, `gateway`,
`web` berjalan.

## 5. Siapkan database

```bash
docker compose exec store npx prisma migrate deploy
docker compose exec store npm run db:seed
```

`db:seed` mengisi `app_settings`, kategori, banner, artikel, dan FAQ. Aman
dijalankan berulang: nilai yang sudah diubah admin tidak ditimpa.

Buat akun OWNER pertama:

1. Daftar lewat `https://store.spnbdigital.id/daftar`, verifikasi email.
2. Jalankan:

```bash
docker compose exec store npm run role -- email@anda.com OWNER
```

3. Masuk ke `https://store.spnbdigital.id/admin`.

## 6. Sinkronisasi katalog pertama

```bash
docker compose exec store npm run sync-diff     # lihat rencana (read-only)
docker compose exec store npm run sync          # tulis katalog
```

Produk tanpa entri SNK tetap `DRAFT`. Publikasikan produk stok akun lewat editor
katalog, lalu unggah akun di panel "Stok akun".

Konten SNK untuk aktivasi produk berasal dari `snk-products.json` di akar repo
(salinan `src/data/products.json` dari repo situs). Setelah SNK berubah, salin
ulang berkas itu, lalu:

```bash
docker compose exec store npx tsx scripts/activate-from-snk.ts --apply
```

## 7. Pekerja terjadwal

Service `jobs` menjalankan tiap 60 detik:

- `npm run sync`: sinkron stok dan harga supplier
- `npm run pay:sweep`: cek status QRIS ke DOKU (sumber kebenaran pembayaran)
- `npm run wa:drain`: kirim antrean notifikasi WhatsApp

Cek log: `docker compose logs -f jobs`.

## 8. WhatsApp gateway

1. Buka `https://store.spnbdigital.id/admin/notifikasi`.
2. Panel WhatsApp menampilkan QR (diperbarui otomatis). Pindai dengan nomor
   khusus SPNB: WhatsApp → Perangkat tertaut → Tautkan perangkat.
3. Status berubah menjadi **Terhubung**. Kirim pesan tes dari panel yang sama.

Sesi pairing disimpan di volume `spnb_wa-session`, jadi tetap hidup setelah restart.

## 9. Cadangan harian

```bash
crontab -e
```

```cron
0 3 * * * /srv/spnb-store/deploy/backup.sh >> /var/log/spnb-backup.log 2>&1
```

Hasil di `/srv/backups`: `db-*.sql.gz`, `media-*.tar.gz`, `wa-session-*.tar.gz`,
disimpan 14 hari. Simpan juga salinan kunci `CREDENTIAL_KEYS` di luar VPS.

## 10. Memperbarui aplikasi

Dari workstation (folder `vps/` pada repo situs):

```bash
cd vps
git add -A
git commit -m "perubahan toko"
git push
```

Di VPS:

```bash
cd /srv/spnb-store
git pull
cd deploy
docker compose --env-file .env up -d --build
docker compose exec store npx prisma migrate deploy
```

Bila ada migrasi baru, jalankan `migrate deploy` **setelah** build selesai dan
sebelum trafik baru masuk.

## 11. Daftar periksa keamanan

1. `PAYMENT_MODE=doku` dan `SUPPLIER_MODE=premiumisme` di produksi.
   `ALLOW_LIVE_PAYMENT_WITH_MOCK_SUPPLIER` biarkan kosong.
2. `NODE_ENV=production` (sudah di `store.env.example`).
3. Firewall: hanya 22, 80, 443 terbuka. Compose tidak memublikasikan 3010 dan 8900.
4. Rotasi kredensial yang pernah dikirim lewat chat: DOKU secret, Premiumisme API
   key, Resend key, `WA_API_TOKEN`.
5. SSH: kunci saja, password login dimatikan, `fail2ban` aktif.
6. Uji alur uang dengan nominal kecil: buat pesanan, bayar QRIS asli, pastikan
   status berubah tanpa menunggu manual.
7. Cek `https://store.spnbdigital.id/robots.txt` dan `/sitemap.xml`.

## 12. Pemecahan masalah

| Gejala | Penyebab dan solusi |
| --- | --- |
| `store` restart terus | `docker compose logs store`; biasanya `DATABASE_URL` salah atau migrasi belum jalan |
| Halaman 502 | Caddy jalan tetapi `store` mati; cek `docker compose ps` |
| Caddy gagal menerbitkan sertifikat | A record `store` belum mengarah ke VPS, atau port 80/443 tertutup |
| Checkout menolak "Saldo supplier tidak mencukupi" | Saldo Premiumisme kurang; produk stok akun sendiri tetap bisa dijual |
| Email verifikasi tidak masuk | `Admin → Notifikasi`: lihat alasan di log email |
| QR WhatsApp tidak muncul | `docker compose logs gateway`; pastikan container jalan dan sesi belum logout |
| Build kehabisan memori | Tambah swap: `fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile` |
