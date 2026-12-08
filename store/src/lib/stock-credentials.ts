import { prisma } from "@/lib/prisma";
import { decryptField, encryptField } from "@/lib/vault";

// Stok akun (D-88): untuk produk milik pemilik dengan pengiriman otomatis,
// admin mengunggah akun sekali lewat editor katalog. Saat pesanan dibayar,
// pemenuhan mengambil akun tersedia dari stok ini dan mengirimkannya sendiri,
// tanpa campur tangan admin. Teks akun tersimpan terenkripsi (D-70).

export const MAX_UPLOAD_LINES = 200;

export function splitCredentialLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

/**
 * Samakan `manual_stock` varian dengan jumlah akun yang benar-benar tersedia.
 * Hanya untuk varian tanpa tautan supplier pada produk AUTO_STOCK; varian
 * supplier dan produk manual murni tidak disentuh.
 */
export async function syncVariantStock(variantId: string): Promise<number> {
  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId },
    select: { supplierVariationId: true, product: { select: { deliveryType: true } } },
  });
  if (!variant || variant.supplierVariationId) return 0;
  if (variant.product.deliveryType !== "AUTO_STOCK") return 0;
  const available = await prisma.stockCredential.count({ where: { variantId, status: "AVAILABLE" } });
  await prisma.productVariant.update({ where: { id: variantId }, data: { manualStock: available } });
  return available;
}

/** Tambah sekumpulan akun (satu baris satu akun) ke stok varian. */
export async function addStockCredentials(variantId: string, raw: string): Promise<number> {
  const lines = splitCredentialLines(raw).slice(0, MAX_UPLOAD_LINES);
  if (lines.length === 0) return 0;
  const last = await prisma.stockCredential.findFirst({
    where: { variantId },
    orderBy: { position: "desc" },
    select: { position: true },
  });
  const base = last?.position ?? 0;
  await prisma.stockCredential.createMany({
    data: lines.map((line, i) => {
      const field = encryptField(line);
      return {
        variantId,
        position: base + 1 + i,
        ciphertext: field.ciphertext,
        nonce: field.nonce,
        keyId: field.keyId,
      };
    }),
  });
  await syncVariantStock(variantId);
  return lines.length;
}

/** Hapus satu akun yang belum terkirim; stok varian dihitung ulang. */
export async function deleteStockCredential(id: string): Promise<boolean> {
  const row = await prisma.stockCredential.findUnique({
    where: { id },
    select: { variantId: true, status: true },
  });
  if (!row || row.status !== "AVAILABLE") return false;
  await prisma.stockCredential.delete({ where: { id } });
  await syncVariantStock(row.variantId);
  return true;
}

/** Pratinjau tersamar untuk panel admin: awalan 4 karakter saja. */
export function maskCredential(field: { keyId: string; nonce: string; ciphertext: string }): string {
  try {
    const text = decryptField(field);
    return `${text.slice(0, 4)}••••${text.length} karakter`;
  } catch {
    return "•••• (terenkripsi)";
  }
}
