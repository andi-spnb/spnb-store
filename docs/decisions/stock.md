# Keputusan: Tahanan stok saat checkout (D-79)

Status: Final (pemilik, 7 Desember 2026)

## Masalah

Stok yang dipakai toko berasal dari cache sinkronisasi supplier (`supplier_variations.stock_cache`, tiap 60 detik) dan stok manual pemilik (`product_variants.manual_stock`). Tanpa mekanisme tambahan, dua pelanggan dapat membuat pesanan dari stok yang sama pada saat bersamaan, membayar keduanya, lalu pesanan kedua baru ditolak supplier (`409 OUT_OF_STOCK`) setelah uang masuk. Kesalahan baru ketahuan setelah pembayaran, sehingga harus ada refund manual.

## Keputusan

1. **Tahanan stok (stock hold)** dibuat di transaksi pembuatan pesanan, satu baris `stock_holds` per item pesanan, dengan `expires_at` = batas waktu pembayaran.
2. **Stok tersedia** = stok mentah - tahanan `ACTIVE` yang belum kedaluwarsa. Angka inilah yang tampil di katalog, halaman produk, dan keranjang, dan yang divalidasi saat menambah keranjang serta saat checkout.
3. **Serialisasi** memakai `SELECT ... FOR UPDATE` pada baris varian (urut id menaik agar tidak deadlock). Pembeli kedua menunggu transaksi pertama selesai, lalu melihat tahanan pembeli pertama dan ditolak dengan pesan yang jelas.
4. **Saat pembayaran terverifikasi**: tahanan menjadi `CONSUMED` **dan** stok mentah dikurangi (`stock_cache` untuk varian supplier, `manual_stock` untuk varian manual), supaya unit yang sudah terjual tidak tampil tersedia lagi sebelum sinkronisasi berikutnya.
5. **Saat pesanan batal atau kedaluwarsa** (`/cancel`, `queryQr` kedaluwarsa, `npm run pay:sweep`): tahanan menjadi `RELEASED` sehingga stok langsung bisa dijual ke pembeli lain.
6. **Saat refund** (admin menandai item `REFUND_PENDING` atau menyetujui klaim `APPROVED_REFUND`): stok item dikembalikan.
7. **Penyapu** `npm run pay:sweep` juga melepas tahanan kedaluwarsa yang pesanannya belum dibayar (jaring pengaman bila webhook/query tidak pernah dipanggil).

## Konsekuensi

- Jendela oversell tinggal satu: stok supplier yang sebenarnya lebih kecil daripada cache (mis. unit terjual di kanal lain) sebelum sinkronisasi berikutnya. Untuk kasus itu jalur `409 OUT_OF_STOCK` tetap berlaku: item masuk antrean admin, pelanggan dapat ganti varian atau refund, dan `supply_attempts` mencegah pengiriman ganda (D-64).
- Stok manual (`manual_stock`) kini berkurang otomatis saat pembayaran dan pulih saat refund, jadi admin tidak perlu mengoreksi manual setelah penjualan biasa.
- Tahanan terlihat di panel admin (`/admin/katalog/[id]`: "stok X · tersedia Y · ditahan Z") agar operasional tahu stok mana yang sedang dikunci pesanan.

## Uji

- 5 pembeli serentak untuk stok 2 (varian manual): tepat 2 pesanan dibuat, 3 ditolak `STOCK`, tahanan `ACTIVE` = 2, stok tampil 0.
- Batal pesanan pemenang: tahanan `RELEASED`, stok kembali 1, pembeli kedua berhasil checkout.
- Kedaluwarsa lewat `queryQr`: `PAYMENT_EXPIRED`, tahanan `RELEASED`, stok kembali.
- `npm run pay:sweep`: pesanan kedaluwarsa disapu dan tahanannya dilepas.
- Pembayaran lunas: tahanan `CONSUMED`, stok mentah berkurang, pembatalan setelah bayar ditolak.
- Refund: stok kembali.

## Rujukan

- `docs/00-decision-log-dan-prd.md` FR-PAY-01/02, FR-CART
- `docs/03-arsitektur-erd-database.md` bagian 6 (pesanan dan pembayaran)
- `docs/02-integrasi-premiumisme.md` (batas 20 pesanan/menit, stok cache)
