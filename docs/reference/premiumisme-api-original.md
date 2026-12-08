https://docs.premiumisme.id/
Format API key
prems_ + 32 karakter heksadesimal = 38 karakter. Contoh: prems_0123456789abcdef0123456789abcdef. Key unik per user — tidak mungkin sama dengan user lain.

Rate limit
1000 request / detik / API key → 429
20 order + topup / menit / key → 429
Semua respons 429 menyertakan header Retry-After.

Error umum
Kode	Arti
400	Parameter tidak valid
401	API key salah / nonaktif
402	Saldo tidak cukup
403	Akun diblokir
404	Produk / pesanan tidak ditemukan
409	Stok habis
429	Rate limit
500	Kesalahan server
502	Gateway pembayaran gagal

tets koneksi
curl --request GET \
  --url https://api.premiumisme.id/api/v1/ping \
  --header 'Accept: application/json' \
  --header 'x-api-key: prems_REDACTED_GANTI_DENGAN_KEY_BARU'
hasil
{
  "success": true,
  "data": {
    "pong": true,
    "user": {
      "id": 858579570,
      "username": "starfz"
    },
    "time": "18/11/2026 16:42:07"
  }
}

daftar semua produk
curl --request GET \
  --url https://api.premiumisme.id/api/v1/products \
  --header 'Accept: application/json' \
  --header 'x-api-key: prems_REDACTED_GANTI_DENGAN_KEY_BARU'

hasil
{
  "success": true,
  "data": [
    {
      "id": "69bf2defe9112ff55c0868c2",
      "name": "Account Basic",
      "description": "S&K / T&C : premiumisme.co",
      "sold": 3209,
      "variations": [
        {
          "name": "Bstation",
          "price": 500,
          "stock": 11
        },
        {
          "name": "Duolingo",
          "price": 500,
          "stock": 73
        }
      ]
    }
  ]
}

Detail satu produk
curl --request GET \
  --url https://api.premiumisme.id/api/v1/products/69bf2defe9112ff55c0868c2 \
  --header 'Accept: application/json' \
  --header 'x-api-key: prems_REDACTED_GANTI_DENGAN_KEY_BARU'

hasil
{
  "success": true,
  "data": {
    "id": "69bf2defe9112ff55c0868c2",
    "name": "Account Basic",
    "description": "S&K / T&C : premiumisme.co",
    "sold": 3209,
    "variations": [
      {
        "name": "Duolingo",
        "price": 500,
        "stock": 73
      }
    ]
  }
}

Cek saldo akun owner/pemilik (Mengembalikan saldo terkini akun pemilik API key. Saldo dipakai untuk membeli produk.)
curl --request GET \
  --url https://api.premiumisme.id/api/v1/balance \
  --header 'Accept: application/json' \
  --header 'x-api-key: prems_REDACTED_GANTI_DENGAN_KEY_BARU'

hasil
{
  "success": true,
  "data": {
    "id": 858579570,
    "username": "starfz",
    "balance": 12500
  }
}

Top up saldo via QRIS 
curl --request POST \
  --url https://api.premiumisme.id/api/v1/topup \
  --header 'Accept: application/json' \
  --header 'Content-Type: application/json' \
  --header 'x-api-key: prems_REDACTED_GANTI_DENGAN_KEY_BARU' \
  --data '{
  "amount": 20000
}'
hasil
{
  "success": true,
  "data": {
    "transaction_id": "TOPUPAPI-18112026-2B1781",
    "amount": 5000,
    "qr_string": "00020101021226650013CO.XENDIT.WWW0118936...63045EDE",
    "expires_in": 900
  }
}
(Membuat QRIS dinamis lewat Xendit. Scan QR dengan e-wallet / m-banking → Xendit memanggil webhook → saldo bertambah otomatis.

QR berlaku 15 menit (expires_in = 900 detik).
Minimal Rp 1.000.
Saldo tidak bertambah sampai pembayaran benar-benar diterima. Pantau lewat GET /api/v1/balance atau cek GET /api/v1/orders/{transaction_id} sampai status berubah paid.
qr_string bisa dirender jadi gambar QR di aplikasi Anda sendiri (EMV QRIS payload).)

Buat pesanan (potong saldo)
curl --request POST \
  --url https://api.premiumisme.id/api/v1/order \
  --header 'Accept: application/json' \
  --header 'Content-Type: application/json' \
  --header 'x-api-key: prems_REDACTED_GANTI_DENGAN_KEY_BARU' \
  --data '{
  "product_id": "69bf2defe9112ff55c0868c2",
  "variation": "Duolingo",
  "quantity": 2
}'
hasil
{
  "success": true,
  "data": {
    "transaction_id": "API-18112026-DADB52",
    "product": "Account Basic",
    "variation": "Duolingo",
    "quantity": 2,
    "unit_price": 500,
    "total": 1000,
    "balance_after": 11500,
    "accounts": [
      "vpdivnbm@apkfor.co:Premium@123",
      "aqtmvgtp@apkfor.co:Premium@123"
    ]
  }
}
(Membeli produk memakai saldo akun.

Urutan proses di server:

Validasi product_id, variation, quantity.
Potong saldo secara atomik (balance >= total). Kalau kurang → 402, saldo tidak berubah.
Reserve akun dari stok. Kalau stok habis → 409, saldo otomatis dikembalikan.
Catat transaksi + tambah stok_terjual.
Kembalikan akun (email:password) di response.
Akun yang dikembalikan adalah satu-satunya salinan — simpan sendiri, tidak bisa diambil ulang lewat API.)

Riwayat transaksi (50 transaksi terakhir milik akun, terbaru lebih dulu. Mencakup pembelian (buy_item) dan deposit (deposit).)
curl --request GET \
  --url https://api.premiumisme.id/api/v1/orders \
  --header 'Accept: application/json' \
  --header 'x-api-key: prems_REDACTED_GANTI_DENGAN_KEY_BARU'

{
  "success": true,
  "data": [
    {
      "nama_produk": "Account Basic",
      "id_transaksi": "API-18112026-DADB52",
      "transaction_type": "buy_item",
      "payment_method": "Saldo",
      "variasi": "Duolingo",
      "jumlah_pembelian": 2,
      "total_bayar": 1000,
      "waktu": "18/11/2026 16:42:07",
      "units": [
        "vpdivnbm@apkfor.co:Premium@123",
        "aqtmvgtp@apkfor.co:Premium@123"
      ]
    }
  ]
}

Detail satu transaksi
curl --request GET \
  --url https://api.premiumisme.id/api/v1/orders/API-18112026-DADB52 \
  --header 'Accept: application/json' \
  --header 'x-api-key: prems_REDACTED_GANTI_DENGAN_KEY_BARU'
hasil
{
  "success": true,
  "data": {
    "nama_produk": "Account Basic",
    "id_transaksi": "API-18112026-DADB52",
    "transaction_type": "buy_item",
    "payment_method": "Saldo",
    "variasi": "Duolingo",
    "jumlah_pembelian": 2,
    "total_bayar": 1000,
    "waktu": "18/11/2026 16:42:07",
    "units": [
      "string"
    ]
  }
}

schemas
- error
{
  "success": false,
  "error": "string"
}

- Variation
{
  "name": "Duolingo",
  "price": 500,
  "stock": 73
}
- Product
{
  "id": "69bf2defe9112ff55c0868c2",
  "name": "Account Basic",
  "description": "S&K / T&C : premiumisme.co",
  "sold": 3209,
  "variations": [
    {
      "name": "Duolingo",
      "price": 500,
      "stock": 73
    }
  ]
}
- PingResponse
{
  "success": true,
  "data": {
    "pong": true,
    "user": {
      "id": 0,
      "username": "string"
    },
    "time": "18/11/2026 16:42:07"
  }
}
- BalanceResponse
{
  "success": true,
  "data": {
    "id": 858579570,
    "username": "starfz",
    "balance": 12500
  }
}
- OrderRequest
{
  "product_id": "69bf2defe9112ff55c0868c2",
  "variation": "Duolingo",
  "quantity": 2
}
- OrderResponse
{
  "success": true,
  "data": {
    "transaction_id": "API-18112026-DADB52",
    "product": "Account Basic",
    "variation": "Duolingo",
    "quantity": 2,
    "unit_price": 500,
    "total": 1000,
    "balance_after": 11500,
    "accounts": [
      "vpdivnbm@apkfor.co:Premium@123"
    ]
  }
}
-HistoryItem
{
  "nama_produk": "Account Basic",
  "id_transaksi": "API-18112026-DADB52",
  "transaction_type": "buy_item",
  "payment_method": "Saldo",
  "variasi": "Duolingo",
  "jumlah_pembelian": 2,
  "total_bayar": 1000,
  "waktu": "18/11/2026 16:42:07",
  "units": [
    "string"
  ]
}
-TopupRequest
{
  "amount": 20000
}
- TopupResponse
{
  "success": true,
  "data": {
    "transaction_id": "TOPUPAPI-18112026-2B1781",
    "amount": 5000,
    "qr_string": "string",
    "expires_in": 900
  }
}