-- Produk manual (milik pemilik, tanpa API supplier): varian boleh tidak
-- tertaut ke supplier_variations, dengan stok dan modal yang diisi admin.
ALTER TABLE "product_variants" DROP CONSTRAINT "product_variants_supplier_variation_id_fkey";

ALTER TABLE "product_variants" ADD COLUMN "manual_cost" INTEGER,
ADD COLUMN "manual_stock" INTEGER,
ALTER COLUMN "supplier_variation_id" DROP NOT NULL;

ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_supplier_variation_id_fkey" FOREIGN KEY ("supplier_variation_id") REFERENCES "supplier_variations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
