import { Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { availableStock, heldQtyMap, heldQtyInTx, rawStock } from "../stock/holds";

// Keranjang server (FR-CART): satu keranjang AKTIF per pengguna (partial
// unique index), baris digabung per varian (D-63), harga selalu dihitung ulang
// dari product_variants.sell_price saat checkout (docs/03 bagian 6.7).

export type CartLine = {
  itemId: string;
  key: string;
  qty: number;
  title: string;
  slug: string;
  variantLabel: string;
  price: number;
  stock: number;
  maxQty: number;
};

export class CartError extends Error {
  constructor(
    message: string,
    readonly code: "VARIANT_NOT_FOUND" | "NOT_PURCHASABLE" | "STOCK" | "MAX_QTY" | "ITEM_NOT_FOUND",
  ) {
    super(message);
  }
}

/**
 * Key varian katalog. Dua bentuk:
 *  - `{external_id supplier}::{nama_variasi persis}` untuk produk dari supplier
 *  - UUID `product_variants.id` untuk produk manual milik pemilik
 */
export async function findVariantByKey(key: string) {
  if (key.includes("::")) {
    const sep = key.indexOf("::");
    const externalId = key.slice(0, sep);
    const nameRaw = key.slice(sep + 2);
    if (!externalId) throw new CartError("Format varian tidak valid", "VARIANT_NOT_FOUND");
    const variation = await prisma.supplierVariation.findFirst({
      where: { supplierProduct: { externalId }, nameRaw },
      include: { productVariant: { include: { product: true, supplierVariation: true } } },
    });
    if (!variation?.productVariant) throw new CartError("Varian tidak ditemukan", "VARIANT_NOT_FOUND");
    return { variation, variant: variation.productVariant, product: variation.productVariant.product };
  }

  const variant = await prisma.productVariant.findUnique({
    where: { id: key },
    include: { product: true, supplierVariation: true },
  });
  if (!variant) throw new CartError("Varian tidak ditemukan", "VARIANT_NOT_FOUND");
  return { variation: variant.supplierVariation, variant, product: variant.product };
}

/**
 * Stok mentah varian: cache supplier atau stok manual yang diisi admin.
 * Stok yang bisa dijual = stok mentah dikurangi tahanan pesanan belum dibayar;
 * lihat `availableStock` di `modules/stock/holds`.
 */
export function variantStock(variant: {
  manualStock: number | null;
  supplierVariation: { stockCache: number } | null;
}): number {
  return rawStock(variant);
}

async function getOrCreateCart(tx: Prisma.TransactionClient, userId: string) {
  const existing = await tx.cart.findFirst({ where: { userId, status: "ACTIVE" } });
  if (existing) return existing;
  try {
    return await tx.cart.create({ data: { userId, status: "ACTIVE" } });
  } catch (error) {
    // Dua permintaan bersamaan: partial index hanya mengizinkan satu keranjang aktif.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const raced = await tx.cart.findFirst({ where: { userId, status: "ACTIVE" } });
      if (raced) return raced;
    }
    throw error;
  }
}

function assertPurchasable(variant: {
  status: string;
  priceCheck: string;
  maxQtyPerOrder: number;
  manualStock: number | null;
  supplierVariation: { stockCache: number; syncStatus: string } | null;
}, qty: number, held: number) {
  if (
    variant.status === "BLOCKED" ||
    variant.status === "ORPHANED" ||
    variant.status !== "PUBLISHED" ||
    variant.supplierVariation?.syncStatus === "ORPHANED"
  ) {
    throw new CartError("Varian ini tidak bisa dibeli saat ini", "NOT_PURCHASABLE");
  }
  if (variant.priceCheck === "BELOW_MARGIN") {
    throw new CartError("Harga varian sedang diperiksa, belum bisa dibeli", "NOT_PURCHASABLE");
  }
  if (qty > variant.maxQtyPerOrder) {
    throw new CartError(`Maksimal ${variant.maxQtyPerOrder} per pesanan`, "MAX_QTY");
  }
  if (qty > availableStock(variant, held)) {
    throw new CartError("Stok tidak cukup", "STOCK");
  }
}

export async function addToCart(userId: string, key: string, qty: number) {
  if (!Number.isInteger(qty) || qty <= 0) throw new CartError("Jumlah tidak valid", "MAX_QTY");
  const { variant } = await findVariantByKey(key);
  const held = (await heldQtyMap([variant.id])).get(variant.id) ?? 0;
  assertPurchasable(variant, qty, held);

  await prisma.$transaction(async (tx) => {
    const cart = await getOrCreateCart(tx, userId);
    const existing = await tx.cartItem.findUnique({
      where: { cartId_variantId: { cartId: cart.id, variantId: variant.id } },
    });
    const total = (existing?.quantity ?? 0) + qty;
    // Periksa ulang di dalam transaksi: tahanan bisa bertambah dari checkout lain.
    const heldNow = (await heldQtyInTx(tx, [variant.id])).get(variant.id) ?? 0;
    assertPurchasable(variant, total, heldNow);
    await tx.cartItem.upsert({
      where: { cartId_variantId: { cartId: cart.id, variantId: variant.id } },
      create: { cartId: cart.id, variantId: variant.id, quantity: qty, unitPriceSnapshot: variant.sellPrice },
      update: { quantity: total, unitPriceSnapshot: variant.sellPrice },
    });
  });
}

export async function updateItemQty(userId: string, itemId: string, qty: number) {
  await prisma.$transaction(async (tx) => {
    const item = await tx.cartItem.findFirst({
      where: { id: itemId, cart: { userId, status: "ACTIVE" } },
      include: { variant: { include: { supplierVariation: true } } },
    });
    if (!item) throw new CartError("Item keranjang tidak ditemukan", "ITEM_NOT_FOUND");
    if (qty <= 0) {
      await tx.cartItem.delete({ where: { id: item.id } });
      return;
    }
    const held = (await heldQtyInTx(tx, [item.variantId])).get(item.variantId) ?? 0;
    assertPurchasable(item.variant, qty, held);
    await tx.cartItem.update({ where: { id: item.id }, data: { quantity: qty } });
  });
}

export async function removeItem(userId: string, itemId: string) {
  const item = await prisma.cartItem.findFirst({
    where: { id: itemId, cart: { userId, status: "ACTIVE" } },
  });
  if (!item) throw new CartError("Item keranjang tidak ditemukan", "ITEM_NOT_FOUND");
  await prisma.cartItem.delete({ where: { id: item.id } });
}

export async function clearCart(userId: string) {
  await prisma.cart.deleteMany({ where: { userId, status: "ACTIVE" } });
}

/** Gabungkan keranjang lokal tamu ke keranjang server saat login (FR-CART-04). */
export async function mergeLocalCart(userId: string, items: { key: string; qty: number }[]) {
  for (const { key, qty } of items) {
    if (!Number.isInteger(qty) || qty <= 0) continue;
    try {
      await addToCart(userId, key, qty);
    } catch {
      // Item lokal yang sudah tidak bisa dibeli dilewati, tidak menggagalkan gabungan.
    }
  }
}

export async function getCartLines(userId: string): Promise<CartLine[]> {
  const cart = await prisma.cart.findFirst({
    where: { userId, status: "ACTIVE" },
    include: {
      items: {
        include: {
          variant: {
            include: {
              product: true,
              supplierVariation: { include: { supplierProduct: true } },
            },
          },
        },
      },
    },
  });
  if (!cart) return [];
  const held = await heldQtyMap(cart.items.map((i) => i.variantId));
  return cart.items.map((item) => ({
    itemId: item.id,
    key: item.variant.supplierVariation
      ? `${item.variant.supplierVariation.supplierProduct.externalId}::${item.variant.supplierVariation.nameRaw}`
      : item.variant.id,
    qty: item.quantity,
    title: item.variant.product.title,
    slug: item.variant.product.slug,
    variantLabel:
      `${item.variant.durationLabel} · ${item.variant.displayName}`.replace(/^ · | · $/, ""),
    price: item.variant.sellPrice,
    stock: availableStock(item.variant, held.get(item.variantId) ?? 0),
    maxQty: item.variant.maxQtyPerOrder,
  }));
}
