# Keputusan: Autentikasi (D-62)

Status: Final (pemilik, 2026-12-01)

## Keputusan

Autentikasi memakai **Better Auth** (pustaka mapan), dengan syarat:

1. Sesi disimpan di database sehingga dapat dicabut per perangkat.
2. Login Google memakai **Google OIDC**.
3. Login email + password memakai hash **argon2id**.
4. Verifikasi email wajib sebelum bisa membeli (FR-AUTH-02).
5. Penautan akun (Google dan email dengan email sama) harus aman, tidak bisa dibajak dengan mendaftar email orang lain.

## Alasan

- Menghindari implementasi autentikasi buatan sendiri (risiko keamanan, waktu pengembangan).
- Better Auth menyediakan skema kanonis (users, accounts, sessions, verifications, two_factor, rate_limit) yang dipakai apa adanya di ERD, ditambah kolom toko: `phone_e164`, `wa_opt_in`, `role` (CUSTOMER/STAFF/OWNER), `status`, `two_factor_enabled`.
- Admin (STAFF/OWNER) wajib TOTP dari plugin two_factor yang sama (D-31).

## Implikasi teknis

- Tabel mengikuti skema kanonis Better Auth; kolom kustom didefinisikan di ERD (`docs/03-arsitektur-erd-database.md` bagian 5.3).
- Rate limit login: 5 percobaan per 15 menit per IP (Better Auth) plus penguncian akun 15 menit setelah 5 kegagalan (`login_attempts`, `email_hash` HMAC).
- Secret di `BETTER_AUTH_SECRET`; Google OAuth di `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`.
- Penyedia email transaksional untuk verifikasi dan reset password masih terbuka (U-29).

## Google login (D-78, 7 Des 2026)

- Penyedia `google` didaftarkan di Better Auth hanya bila `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET` terisi; tanpa itu tombol tidak dirender dan `/api/auth/sign-in/social` menjawab `PROVIDER_NOT_FOUND` (tidak ada UI rusak).
- Redirect URI wajib: `{APP_BASE_URL}/api/auth/callback/google` (lokal `http://localhost:3010/...`, produksi `https://store.spnbdigital.id/...`).
- `prompt: "select_account"` agar pengguna dengan beberapa akun Google memilih akun yang benar.
- `accountLinking: { enabled: true, trustedProviders: ["google"], allowDifferentEmails: false }`: pengguna yang sudah punya akun email + kata sandi boleh masuk dengan Google pada email yang sama, karena Google memverifikasi kepemilikan email. Email berbeda tidak pernah ditautkan.
- Pengguna Google dibuat dengan `role = CUSTOMER`, `emailVerified = true` (dari Google), `waOptIn = false`. Verifikasi email saat checkout otomatis terpenuhi.
- Kesalahan OAuth dikembalikan ke halaman asal (`errorCallbackURL`) dan diterjemahkan: `access_denied`, `account_not_linked`, `signup_disabled`, `state_mismatch`/`please_restart_the_process`, `provider not found`, sisanya pesan umum.


## Bug sesi saat checkout (D-84, 7 Des 2026)

Gejala: pengguna yang sudah masuk tetap diminta login saat menekan "Buat Pesanan" atau membuka `/checkout`.

Penyebab, dua lapis:

1. **Batas laju `GET /api/auth/get-session`.** Batas global Better Auth 200 permintaan per 15 menit per IP ikut berlaku untuk endpoint baca sesi. Endpoint ini dipanggil setiap muat halaman dan oleh setiap komponen yang membaca sesi, jadi bucket cepat habis; setelah itu setiap pembacaan sesi dibalas `429` dan aplikasi menyimpulkan "tamu".
2. **Sesi dibaca per komponen.** `Header` dan `CartProvider` sama-sama memanggil `authClient.useSession()`. Satu muat halaman menembak beberapa permintaan, dan bila salah satunya gagal (429/5xx), komponen itu menurunkan pengguna yang sudah masuk menjadi tamu, sehingga keranjang tampil sebagai keranjang tamu dan checkout menampilkan "Masuk dulu".

Perbaikan:

- `get-session` dikecualikan dari batas ketat: `customRules["/get-session"] = { window: 60, max: 600 }`; batas global dinaikkan ke 900/15 menit; batas ketat tetap di endpoint yang bisa disalahgunakan (`sign-in` 5/15 menit, `sign-up` 5/jam, `forget-password` 3/15 menit, `reset-password` 5/15 menit, `send-verification-email` 5/15 menit).
- Satu sumber sesi di klien: `src/components/SessionProvider.tsx` dengan cache 60 detik, penggabungan permintaan yang berjalan, dan percobaan ulang bertahap pada 429/5xx. Kegagalan **tidak pernah** menurunkan pengguna yang sudah masuk menjadi tamu: nilai terakhir yang diketahui dipertahankan.
- Sumber keranjang ditentukan server, bukan klien: `GET /api/cart` menjawab `200` (keranjang server) atau `401` (tamu). `CartProvider` tidak lagi bertanya ke sesi untuk memutuskan, dan memakai status `unknown` (bukan "tamu") bila server membalas galat sementara; halaman checkout menampilkan "Sedang memeriksa sesi akun Anda…" dengan tombol muat ulang, bukan CTA login.
- Setelah masuk, daftar, keluar, dan verifikasi email, `refreshSession()` membersihkan cache agar header dan keranjang langsung mengikuti.
- `POST /api/orders` yang membalas `401` kini menampilkan pesan "Sesi akun tidak terbaca. Muat ulang halaman ini…" alih-alih pesan umum.

Verifikasi: 60 panggilan `get-session` berturut-turut semuanya `200`; masuk lewat form → `/keranjang` menampilkan tombol "Lanjut ke Checkout" → `/checkout` tanpa CTA login → "Buat Pesanan & Bayar" membuat pesanan `SPNB-ASG3W9` dan mengalihkan ke `/pesan/[orderNo]` dengan QRIS; alur tamu (keranjang lokal → masuk) tetap menggabungkan keranjang ke server dan membersihkan localStorage.

## Rujukan

- `docs/00-decision-log-dan-prd.md` D-03, D-31, D-62
- `docs/03-arsitektur-erd-database.md` bagian 5.3 dan 8
