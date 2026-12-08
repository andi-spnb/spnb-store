# Keputusan: Notifikasi WhatsApp (U-11)

Status: Final (pemilik, 6 Desember 2026)

## Keputusan

Notifikasi WhatsApp dikirim lewat **gateway WhatsApp yang dibuat sendiri**,
seperti Fonnte tetapi **dikhususkan untuk SPNB DIGITAL** (nomor, sesi, dan
API hanya untuk toko ini). Gateway berjalan di VPS yang sama, bukan layanan
pihak ketiga berlangganan. Sistem toko tidak memanggil penyedia mana pun
langsung, hanya memanggil gateway milik sendiri lewat satu adapter.

## Kontrak gateway (yang dibangun pemilik)

Gateway menerima satu endpoint kirim pesan:

- `POST {WA_BASE_URL}` (default `http://127.0.0.1:8900/send`)
- Header: `Authorization: Bearer {WA_API_TOKEN}`, `content-type: application/json`
- Body: `{ "target": "+6281234567890", "message": "teks notifikasi" }`
- Respons sukses: HTTP 200 (apa pun badannya; gagal = selain 200)

Aturan:

1. Pesan **tidak pernah memuat kredensial akun** (docs/03 bagian 5.7); hanya
   status pesanan dan tautan halaman pesanan.
2. Nomor tujuan dari `users.phone_e164` (format +62). Bila kosong atau
   `wa_opt_in` false, notifikasi ditandai `SKIPPED`, bukan gagal.
3. Kirim tidak boleh menggagalkan pesanan; gagal dikirim ulang terbatas
   (default 3 percobaan) lewat antrean `notifications`.

## Implikasi teknis

- Adapter: `store/src/modules/notifications/` (`gateway.ts` memanggil kontrak
  di atas; `mock.ts` untuk development).
- Worker pengirim: `scripts/drain-notifications.ts` (dan dipicu setelah
  pembayaran/pemenuhan di development).
- Environment: `WA_PROVIDER=mock|gateway`, `WA_BASE_URL`, `WA_API_TOKEN`.
- Nama penyedia pihak ketiga yang dipakai gateway (Fonnte, Wablas, Watzap,
  Baileys, dsb.) bebas; cukup gateway yang menyesuaikan kontrak di atas.

## Rujukan

- `docs/00-decision-log-dan-prd.md` FR-NOT-xx, D-65
- `docs/03-arsitektur-erd-database.md` bagian 5.7 (tabel `notifications`) dan 8
