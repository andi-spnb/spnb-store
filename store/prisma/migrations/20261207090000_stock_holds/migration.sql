-- Tahanan stok checkout (D-79): mencegah dua pembeli membayar unit terakhir.
-- Ditulis manual karena  meminta reset saat ada drift.

-- CreateEnum
CREATE TYPE "HoldStatus" AS ENUM ('ACTIVE', 'CONSUMED', 'RELEASED');

-- CreateTable
CREATE TABLE "stock_holds" (
    "id" TEXT NOT NULL,
    "variant_id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "qty" INTEGER NOT NULL,
    "status" "HoldStatus" NOT NULL DEFAULT 'ACTIVE',
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closed_at" TIMESTAMPTZ(3),

    CONSTRAINT "stock_holds_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "stock_holds_variant_id_status_idx" ON "stock_holds"("variant_id", "status");

-- CreateIndex
CREATE INDEX "stock_holds_order_id_status_idx" ON "stock_holds"("order_id", "status");

-- CreateIndex
CREATE INDEX "stock_holds_status_expires_at_idx" ON "stock_holds"("status", "expires_at");

-- AddForeignKey
ALTER TABLE "stock_holds" ADD CONSTRAINT "stock_holds_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_holds" ADD CONSTRAINT "stock_holds_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
