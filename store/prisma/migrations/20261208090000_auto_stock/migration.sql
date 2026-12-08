-- Stok akun untuk pengiriman otomatis produk milik pemilik (D-88): admin
-- mengunggah akun sekali, sistem yang mengirim saat pesanan dibayar.
CREATE TABLE "stock_credentials" (
    "id" TEXT NOT NULL,
    "variant_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "ciphertext" TEXT NOT NULL,
    "nonce" TEXT NOT NULL,
    "key_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'AVAILABLE',
    "delivered_credential_id" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "delivered_at" TIMESTAMPTZ(3),

    CONSTRAINT "stock_credentials_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "stock_credentials_variant_id_status_idx" ON "stock_credentials"("variant_id", "status");

ALTER TABLE "stock_credentials" ADD CONSTRAINT "stock_credentials_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "stock_credentials" ADD CONSTRAINT "stock_credentials_delivered_credential_id_fkey" FOREIGN KEY ("delivered_credential_id") REFERENCES "delivered_credentials"("id") ON DELETE SET NULL ON UPDATE CASCADE;
