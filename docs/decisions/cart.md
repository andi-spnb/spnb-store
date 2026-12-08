# Keputusan: Keranjang dan Arti Quantity (U-05)

Status: Final (pemilik, 2026-12-02)

## Keputusan

1. **Quantity per paket.** Stok dan `quantity` pada variasi "5 Akun"/"10 pcs" dihitung **per paket**: satu `POST /order` dengan `quantity` 1 untuk variasi "5 Akun" membeli satu paket berisi 5 akun. `quantity` yang lebih besar berarti membeli beberapa paket sekaligus.
2. **Penggabungan baris (D-63).** Baris keranjang dengan varian yang sama digabung, sehingga item pesanan unik per `(order, variant)` dan satu `POST /order` per item dengan `quantity` total.
3. **Batas konservatif.** Karena batas maksimum `quantity` per `POST /order` belum diketahui dari supplier (U-25), sistem memakai batas konfigurasi `max_qty_per_order` per varian (default 5) sampai T-04/T-05 memberi bukti lapangan.

## Alasan

- Respons nyata `POST /order` (T-03): `quantity` 1 menghasilkan `accounts` 1 elemen, `unit_price` = harga katalog, `total` = `unit_price × quantity`. Perilaku ini konsisten dengan pembelian per paket.
- Mencegah salah potong saldo: tanpa aturan ini, "5 Akun" bisa terkirim sebagai 5 pembelian terpisah atau sebaliknya.

## Implikasi teknis

- Stok variasi `stok` berarti jumlah paket yang tersisa.
- `order_items.quantity` = jumlah paket; `quantity × unit_price` = `line_total`.
- Penggabungan baris keranjang dilakukan di layanan keranjang, bukan di UI saja.

## Rujukan

- `docs/02-integrasi-premiumisme.md` bagian 7.1 dan 12 (U-05, U-25)
- `docs/00-decision-log-dan-prd.md` FR-CART-xx, FR-FUL-01
