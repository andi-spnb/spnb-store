# SPNB STORE (VPS)

Repositori unit VPS untuk SPNB DIGITAL: toko Next.js, gateway WhatsApp, database,
pekerja terjadwal, dan deploy Docker Compose.

Halaman utama (`spnbdigital.id`) dan SNK (`snk.spnbdigital.id`) **tidak ada di
sini**; keduanya statis di cPanel dengan repo terpisah.

Panduan deploy lengkap: [DEPLOY.md](./DEPLOY.md).

## Struktur

```
store/        Next.js 16 + Prisma: katalog, auth, checkout QRIS DOKU,
              pemenuhan, kredensial terenkripsi, panel admin
wa-gateway/   gateway WhatsApp gaya Fonnte (Baileys)
deploy/       docker compose, Caddyfile, contoh env, backup.sh
fixtures/     contoh respons supplier untuk SUPPLIER_MODE=mock
docs/         arsitektur, ERD, keputusan, integrasi DOKU/Premiumisme
store/snk-products.json   data SNK untuk scripts/activate-from-snk.ts
```

## Menjalankan lokal

Butuh PostgreSQL (mis. container di port 5433).

```bash
cd store
cp .env.example .env          # isi DATABASE_URL
npm install
npm run db:migrate
npm run sync                  # SUPPLIER_MODE=mock
npm run dev                   # http://localhost:3010
```

Gateway WhatsApp:

```bash
cd wa-gateway
cp .env.example .env          # isi WA_API_TOKEN
npm install
npm run dev                   # http://127.0.0.1:8900
```

## Verifikasi

```bash
cd store
npm run typecheck
npm run build
npm run sync-diff
npm run stock:audit
```

## Catatan konten SNK

`snk-products.json` adalah salinan `src/data/products.json` dari repo situs
(cPanel). Bila SNK diperbarui, salin berkas itu lalu jalankan:

```bash
cd store
npx tsx scripts/activate-from-snk.ts --apply
```

Data yang dibaca: `store/snk-products.json` (atau `SNK_PRODUCTS_PATH` bila diisi).
