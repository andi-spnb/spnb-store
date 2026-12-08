import { Prisma, type HoldStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

// Tahanan stok (D-79): setiap pesanan yang belum dibayar menahan stok variannya
// sampai `payment_expires_at`. Stok tersedia = stok mentah (cache supplier atau
// stok manual) dikurangi tahanan ACTIVE yang belum kedaluwarsa. Dengan begitu
// dua pembeli tidak bisa membayar unit terakhir pada saat bersamaan.
//
// Kunci baris (`SELECT ... FOR UPDATE`) hanya dipakai di pembuatan pesanan; jalur
// baca (katalog, keranjang) cukup menghitung tahanan tanpa kunci.

export type HeldQty = Map<string, number>;

/** Ringkas tahanan ACTIVE per varian untuk sekumpulan id (dipakai daftar). */
export async function heldQtyMap(variantIds: string[], now = new Date()): Promise<HeldQty> {
  if (variantIds.length === 0) return new Map();
  const rows = await prisma.stockHold.groupBy({
    by: ["variantId"],
    where: { variantId: { in: variantIds }, status: "ACTIVE" as HoldStatus, expiresAt: { gt: now } },
    _sum: { qty: true },
  });
  return new Map(rows.map((r) => [r.variantId, r._sum.qty ?? 0]));
}

/** Ringkas tahanan ACTIVE di dalam transaksi (tanpa kunci baris). */
export async function heldQtyInTx(
  tx: Prisma.TransactionClient,
  variantIds: string[],
  now = new Date(),
): Promise<HeldQty> {
  if (variantIds.length === 0) return new Map();
  const rows = await tx.stockHold.groupBy({
    by: ["variantId"],
    where: { variantId: { in: variantIds }, status: "ACTIVE" as HoldStatus, expiresAt: { gt: now } },
    _sum: { qty: true },
  });
  return new Map(rows.map((r) => [r.variantId, r._sum.qty ?? 0]));
}

/** Stok mentah varian: cache stok supplier, atau stok manual milik pemilik. */
export function rawStock(variant: {
  manualStock: number | null;
  supplierVariation: { stockCache: number } | null;
}): number {
  return variant.supplierVariation?.stockCache ?? variant.manualStock ?? 0;
}

/** Stok yang benar-benar bisa dijual sekarang. */
export function availableStock(
  variant: {
    manualStock: number | null;
    supplierVariation: { stockCache: number } | null;
  },
  held: number,
): number {
  return Math.max(0, rawStock(variant) - held);
}

/**
 * Kunci baris varian untuk pembuatan pesanan. Urutan id menaik mencegah
 * deadlock saat dua pesanan memuat varian yang sama dengan urutan berbeda.
 */
export async function lockVariants(tx: Prisma.TransactionClient, variantIds: string[]) {
  const ids = [...new Set(variantIds)].sort();
  if (ids.length === 0) return;
  await tx.$queryRaw`SELECT id FROM product_variants WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE`;
}

/** Catat tahanan untuk seluruh item pesanan yang baru dibuat. */
export async function createHolds(
  tx: Prisma.TransactionClient,
  orderId: string,
  items: { variantId: string; quantity: number }[],
  expiresAt: Date,
) {
  if (items.length === 0) return;
  await tx.stockHold.createMany({
    data: items.map((i) => ({ orderId, variantId: i.variantId, qty: i.quantity, expiresAt })),
  });
}

/** Lepas tahanan (pesanan batal/kedaluwarsa, atau stok tidak lagi dipesan). */
export async function releaseHoldsForOrder(orderId: string): Promise<number> {
  const res = await prisma.stockHold.updateMany({
    where: { orderId, status: "ACTIVE" },
    data: { status: "RELEASED", closedAt: new Date() },
  });
  return res.count;
}

/**
 * Kurangi stok mentah karena pesanan dibayar. Tahanan saja tidak cukup: setelah
 * CONSUMED, unit itu harus tetap terhitung terjual sampai sinkronisasi supplier
 * berikutnya membawa angka baru, atau sampai admin mengembalikan stok karena refund.
 */
export async function deductStockForOrder(tx: Prisma.TransactionClient, orderId: string): Promise<void> {
  const items = await tx.orderItem.findMany({
    where: { orderId },
    select: { quantity: true, variant: { select: { id: true, supplierVariationId: true } } },
  });
  for (const item of items) {
    if (item.variant.supplierVariationId) {
      await tx.$executeRaw`UPDATE supplier_variations SET stock_cache = GREATEST(0, stock_cache - ${item.quantity}) WHERE id = ${item.variant.supplierVariationId}`;
    } else {
      await tx.$executeRaw`UPDATE product_variants SET manual_stock = GREATEST(0, COALESCE(manual_stock, 0) - ${item.quantity}) WHERE id = ${item.variant.id}`;
    }
  }
}

/** Kembalikan stok satu item (refund/pembatalan setelah dibayar). */
export async function restoreStockForItem(itemId: string): Promise<void> {
  const item = await prisma.orderItem.findUnique({
    where: { id: itemId },
    select: { quantity: true, variant: { select: { id: true, supplierVariationId: true } } },
  });
  if (!item) return;
  if (item.variant.supplierVariationId) {
    await prisma.$executeRaw`UPDATE supplier_variations SET stock_cache = stock_cache + ${item.quantity} WHERE id = ${item.variant.supplierVariationId}`;
  } else {
    await prisma.$executeRaw`UPDATE product_variants SET manual_stock = COALESCE(manual_stock, 0) + ${item.quantity} WHERE id = ${item.variant.id}`;
  }
}

/** Pakai tahanan: stok sudah menjadi milik pesanan yang dibayar. */
export async function consumeHoldsForOrder(orderId: string): Promise<number> {
  const res = await prisma.stockHold.updateMany({
    where: { orderId, status: "ACTIVE" },
    data: { status: "CONSUMED", closedAt: new Date() },
  });
  return res.count;
}

/**
 * Sapu tahanan yang kedaluwarsa tetapi pesanannya belum dibayar (worker berkala).
 * Tahanan pada pesanan yang sudah dibayar tidak disentuh.
 */
export async function sweepExpiredHolds(now = new Date()): Promise<number> {
  const res = await prisma.stockHold.updateMany({
    where: {
      status: "ACTIVE",
      expiresAt: { lt: now },
      order: { status: { in: ["PENDING_PAYMENT", "PAYMENT_FAILED", "PAYMENT_EXPIRED", "CANCELLED"] } },
    },
    data: { status: "RELEASED", closedAt: now },
  });
  return res.count;
}
