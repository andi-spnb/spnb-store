# Spesifikasi Gateway WhatsApp SPNB DIGITAL v0.1

Draft 0.1 | 6 Desember 2026 | Keputusan: `docs/decisions/whatsapp.md` (U-11).
Gateway dibuat sendiri, seperti Fonnte tetapi dikhususkan untuk SPNB DIGITAL.
Dokumen ini acuan pembangunan gateway; toko tidak berubah karena kontrak API
sudah tetap.

## 1. Peran dan Batas

- Gateway **hanya melayani SPNB DIGITAL**: satu nomor WhatsApp khusus toko,
  sesi khusus, API khusus. Tidak diperuntukkan nomor atau pelanggan lain.
- Gateway mengirim pesan **transaksional** ke pelanggan yang opt-in: status
  pembayaran, kredensial siap, pesanan selesai. Tidak untuk broadcast marketing.
- Kredensial akun **tidak pernah** melewati gateway (docs/03 bagian 5.7).

## 2. Rekomendasi Teknologi

| Komponen | Pilihan | Alasan |
| --- | --- | --- |
| Runtime | Node.js 20+ | Sama dengan toko; satu VPS |
| Pustaka WA | Baileys (`@whiskeysockets/baileys`) | Multi-device tanpa browser, ringan untuk VPS kecil; whatsapp-web.js (Puppeteer) sebagai alternatif bila lebih nyaman |
| Penyimpanan sesi | Folder kredensial per perangkat di volume Docker | Sesi bertahan restart; ikut backup |
| Antrean kirim | Antrean dalam proses (array + worker loop) | Volume pesanan kecil; tanpa komponen baru |
| Deployment | Docker Compose, layanan `wa-gateway`, port hanya di jaringan internal | Sama dengan `web`, `worker`, `postgres` (D-59) |

## 3. API Gateway

Base URL: `http://wa-gateway:8900` (internal; tidak diekspos ke publik).

| Endpoint | Fungsi |
| --- | --- |
| `POST /send` | Kirim pesan teks. `{ "target": "+628…", "message": "…" }` |
| `GET /status` | Status koneksi: `connected` / `disconnected` / `waiting-qr` |
| `GET /qr` | QR pairing (PNG atau data URL) untuk menautkan perangkat baru |
| `POST /logout` | Putuskan sesi (keluar dari WhatsApp) |

Autentikasi: header `Authorization: Bearer {WA_API_TOKEN}`. Token hanya di
environment; salah token = HTTP 401. Semua endpoint lain = 404.

Respons `POST /send`: HTTP 200 + `{ "id": "<id pesan>" }` bila masuk antrean
kirim; HTTP 503 bila gateway belum terhubung (pemanggil akan mencoba ulang).
Kontrak ini yang sudah dipakai adapter toko
(`store/src/modules/notifications/gateway.ts`).

## 4. Alur Kirim

1. `POST /send` divalidasi (token, format target E.164, teks tidak kosong,
   maksimum 4096 karakter) lalu masuk antrean, respons langsung.
2. Worker antrean mengirim satu per satu dengan jeda acak 3-6 detik antar
   pesan (menghindari pola flood).
3. Hasil kirim dicatat: `sent` / `failed` + alasan (bukan isi pesan).
4. Pesan gagal karena koneksi: antrean menahan sampai tersambung kembali
   (antrean in-memory hilang saat restart; dapat diterima karena toko punya
   retry sendiri).

## 5. Sesi dan Koneksi

- Saat pertama dibuka: `GET /qr` → scan dari WhatsApp perangkat utama
  (nomor khusus SPNB, bukan nomor pribadi).
- Kredensial sesi disimpan di volume; gateway hidup ulang tanpa scan ulang.
- Koneksi putus: reconnect otomatis dengan backoff (1s, 5s, 15s, 60s, maks 5 menit).
- State koneksi diekspos di `/status` dan dicatat di log; toko menandai
  notifikasi `FAILED`/retry dari sisi sendiri bila gateway 503.

## 6. Keamanan

- Token bearer acak 32 byte; rotasi tanpa deploy (env).
- Port hanya listen di jaringan Docker internal; tidak ada port publik.
- Log tidak mencatat isi pesan maupun nomor lengkap (cukup akhiran 4 digit).
- Batas laju: maksimum 20 pesan/menit (cukup untuk volume toko, jauh dari ambang spam).
- IP allowlist tidak perlu karena tidak diekspos; bila nanti diekspos, wajib allowlist IP VPS toko.

## 7. Risiko dan Mitigasi

| Risiko | Mitigasi |
| --- | --- |
| Nomor diblokir WhatsApp (API tidak resmi) | Nomor khusus SPNB; hanya pesan transaksional ke pelanggan opt-in; jeda antar kirim; volume rendah |
| Sesi hilang (perangkat keluar) | `/status` + alert ke admin; pairing ulang lewat `/qr` |
| Gateway mati | Docker restart policy; toko mencoba ulang otomatis (3x) |
| Perubahan protokol Baileys | Kunci versi pustaka; uji naik versi di staging |

## 8. Kriteria Penerimaan

1. `POST /send` dengan token benar mengirim pesan ke nomor tujuan.
2. Token salah → 401; endpoint lain → 404.
3. Gateway direstart → sesi bertahan tanpa scan ulang.
4. `GET /status` mencerminkan keadaan sebenarnya (terhubung/terputus).
5. 10 pesan beruntun terkirim dengan jeda, tanpa kehilangan.
6. Gateway 503 saat terputus; toko mencoba ulang dan berhasil setelah tersambung.

## 9. Variabel Environment Gateway

| Variabel | Isi |
| --- | --- |
| `WA_API_TOKEN` | Token bearer untuk toko |
| `WA_PORT` | Default 8900 |
| `WA_SESSION_PATH` | Folder volume sesi |
| `WA_LOG_LEVEL` | `info` (default), `error` |

Variabel di sisi toko: `WA_PROVIDER=gateway`, `WA_BASE_URL=http://wa-gateway:8900/send`,
`WA_API_TOKEN` (sama dengan gateway).

## 10. Rujukan

- `docs/decisions/whatsapp.md` (keputusan U-11)
- `docs/03-arsitektur-erd-database.md` bagian 3 (komponen), 5.7 (antrean notifikasi), 8 (keamanan)
- `docs/00-decision-log-dan-prd.md` FR-NOT-xx
