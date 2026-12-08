import type { PrismaClient, Prisma } from "@prisma/client";
import type { SupplierAdapter, SupplierProductRaw } from "../supplier-adapter/types";
import { computeSellPrice } from "../../lib/pricing";
import { BLOCKED_REASON, BLOCKED_SUPPLIER_IDS, UNCATEGORIZED_SLUG } from "./config";

export type SyncSummary = {
  productsSeen: number;
  newProducts: number;
  newVariations: number;
  updatedVariations: number;
  orphanedVariations: number;
  missingProducts: number;
  costChanges: number;
  belowMargin: number;
  blockedProducts: number;
  warnings: string[];
};

const slugify = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "produk";

/** Pecah nama variasi supplier: "1 Bulan ∙ 1 Akun" -> durasi "1 Bulan", tampil "1 Akun". */
function splitVariationName(name: string): { durationLabel: string; displayName: string } {
  const parts = name.split(/\s*[∙•|]\s*/).map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2) return { durationLabel: parts[0], displayName: parts.slice(1).join(" · ") };
  return { durationLabel: name.trim(), displayName: name.trim() };
}

/**
 * Sinkronisasi katalog supplier (docs/02 bagian 5):
 * - produk/variasi baru -> DRAFT, hilang/berganti nama -> ORPHANED/MISSING
 * - perubahan modal -> riwayat + pengecekan margin (D-19)
 * - sinkronisasi tidak pernah mengubah status BLOCKED/HIDDEN atau konten admin
 * - kegagalan validasi membatalkan seluruh sinkronisasi (satu transaksi)
 */
/**
 * Nama variasi untuk pencocokan: API kadang mengganti pemisah (•, ∙, ·, |)
 * tanpa mengubah produk. Normalisasi membuat variasi lama tetap terhubung
 * alih-alih menjadi ORPHANED, lalu nameRaw mengikuti nama terbaru dari API.
 */
function normalizeVariationName(name: string): string {
  return name
    .replace(/[•∙·▪∙]/g, "-")
    .replace(/[|·]/g, "-")
    .replace(/\s+/g, "")
    .toLowerCase();
}


export async function runCatalogSync(
  prisma: PrismaClient,
  adapter: SupplierAdapter,
): Promise<SyncSummary> {
  const run = await prisma.syncRun.create({ data: { type: "catalog", status: "RUNNING" } });

  try {
    const products = await adapter.getProducts();
    const summary = await applyCatalog(prisma, products);
    await prisma.syncRun.update({
      where: { id: run.id },
      data: { status: "SUCCESS", finishedAt: new Date(), summary },
    });
    return summary;
  } catch (error) {
    await prisma.syncRun.update({
      where: { id: run.id },
      data: { status: "FAILED", finishedAt: new Date(), summary: { error: String(error) } },
    });
    await prisma.alert.create({
      data: {
        severity: "CRITICAL",
        type: "CATALOG_SYNC_FAILED",
        message: `Sinkronisasi katalog gagal: ${error instanceof Error ? error.message : String(error)}`,
        dedupeKey: `catalog-sync:${run.id}`,
      },
    });
    throw error;
  }
}

async function applyCatalog(
  prisma: Prisma.TransactionClient,
  products: SupplierProductRaw[],
): Promise<SyncSummary> {
  const now = new Date();
  const summary: SyncSummary = {
    productsSeen: products.length,
    newProducts: 0,
    newVariations: 0,
    updatedVariations: 0,
    orphanedVariations: 0,
    missingProducts: 0,
    costChanges: 0,
    belowMargin: 0,
    blockedProducts: 0,
    warnings: [],
  };

  await prisma.$transaction(async (tx) => {
    const uncategorized = await tx.category.upsert({
      where: { slug: UNCATEGORIZED_SLUG },
      create: { name: "Lainnya", slug: UNCATEGORIZED_SLUG, sort: 999 },
      update: {},
    });

    const seenProductIds = new Set<string>();
    const seenVariationIds = new Set<string>();

    for (const p of products) {
      seenProductIds.add(p.id);

      // 5. cek kewajaran: stok produk vs jumlah stok variasinya
      const stockSum = p.variasi.reduce((acc, v) => acc + v.stok, 0);
      if (stockSum !== p.stok) {
        summary.warnings.push(`Stok produk ${p.nama} (${p.stok}) != jumlah stok variasi (${stockSum})`);
      }

      const blocked = BLOCKED_SUPPLIER_IDS.has(p.id);

      const supplierProduct = await tx.supplierProduct.upsert({
        where: { externalId: p.id },
        create: {
          externalId: p.id,
          nameRaw: p.nama,
          descriptionRaw: p.deskripsi,
          stockCache: p.stok,
          soldRaw: p.terjual,
          lastSeenAt: now,
          syncStatus: "ACTIVE",
        },
        update: {
          nameRaw: p.nama,
          descriptionRaw: p.deskripsi,
          stockCache: p.stok,
          soldRaw: p.terjual,
          lastSeenAt: now,
          syncStatus: "ACTIVE",
        },
      });

      // Produk draf dibuat sekali per produk supplier; konten diisi admin (D-08).
      let draftProduct = await tx.product.findFirst({
        where: { variants: { some: { supplierVariation: { supplierProductId: supplierProduct.id } } } },
      });
      if (!draftProduct) {
        const base = slugify(p.nama);
        const slug = (await tx.product.findUnique({ where: { slug: base } })) ? `${base}-${p.id.slice(0, 6)}` : base;
        draftProduct = await tx.product.create({
          data: {
            categoryId: uncategorized.id,
            title: p.nama,
            slug,
            summary: "",
            description: "",
            usageGuide: "",
            warrantyText: "",
            deliveryType: "AUTO",
            status: blocked ? "BLOCKED" : "DRAFT",
            blockedReason: blocked ? BLOCKED_REASON : null,
          },
        });
        summary.newProducts += 1;
      } else if (blocked && draftProduct.status !== "BLOCKED") {
        // Blokir tidak pernah dilepas oleh sinkronisasi, hanya ditambahkan.
        await tx.product.update({
          where: { id: draftProduct.id },
          data: { status: "BLOCKED", blockedReason: BLOCKED_REASON },
        });
      }
      if (blocked) summary.blockedProducts += 1;

      const existingVariations = await tx.supplierVariation.findMany({
        where: { supplierProductId: supplierProduct.id },
      });

      for (const v of p.variasi) {
        let existing = await tx.supplierVariation.findUnique({
          where: {
            supplierProductId_nameRaw: { supplierProductId: supplierProduct.id, nameRaw: v.nama },
          },
          include: { productVariant: true },
        });
        if (!existing) {
          // Cocokkan nama yang hanya berbeda pemisah/pemisah spasi.
          const wanted = normalizeVariationName(v.nama);
          const sibling = existingVariations.find(
            (x) => x.syncStatus === "ACTIVE" && normalizeVariationName(x.nameRaw) === wanted,
          );
          if (sibling) existing = await tx.supplierVariation.findUnique({ where: { id: sibling.id }, include: { productVariant: true } });
        }

        if (!existing) {
          const variation = await tx.supplierVariation.create({
            data: {
              supplierProductId: supplierProduct.id,
              nameRaw: v.nama,
              cost: v.harga,
              stockCache: v.stok,
              lastSeenAt: now,
              syncStatus: "ACTIVE",
            },
          });
          await tx.supplierCostHistory.create({
            data: { supplierVariationId: variation.id, cost: v.harga },
          });
          summary.newVariations += 1;

          const { durationLabel, displayName } = splitVariationName(v.nama);
          const { sellPrice } = computeSellPrice(v.harga);
          await tx.productVariant.create({
            data: {
              productId: draftProduct.id,
              supplierVariationId: variation.id,
              displayName,
              durationLabel,
              sellPrice,
              priceCheck: "OK",
              status: blocked ? "BLOCKED" : "DRAFT",
            },
          });
          seenVariationIds.add(variation.id);
          continue;
        }

        seenVariationIds.add(existing.id);

        if (existing.cost !== v.harga) {
          await tx.supplierCostHistory.create({
            data: { supplierVariationId: existing.id, cost: v.harga },
          });
          summary.costChanges += 1;
        }

        await tx.supplierVariation.update({
          where: { id: existing.id },
          data: { nameRaw: v.nama, cost: v.harga, stockCache: v.stok, lastSeenAt: now, syncStatus: "ACTIVE" },
        });

        // Pengecekan margin (D-19): override admin dipertahankan, hanya dicek;
        // tanpa override, harga jual mengikuti modal terbaru.
        const variant = existing.productVariant;
        if (variant && variant.status !== "BLOCKED") {
          if (variant.markupOverrideMode != null && variant.markupOverrideValue != null) {
            const check = computeSellPrice(v.harga, {
              mode: variant.markupOverrideMode,
              value: variant.markupOverrideValue,
            });
            if (check.priceCheck !== variant.priceCheck) {
              await tx.productVariant.update({
                where: { id: variant.id },
                data: { priceCheck: check.priceCheck },
              });
            }
            if (check.priceCheck === "BELOW_MARGIN") summary.belowMargin += 1;
          } else if (variant.sellPrice !== computeSellPrice(v.harga).sellPrice) {
            await tx.productVariant.update({
              where: { id: variant.id },
              data: { sellPrice: computeSellPrice(v.harga).sellPrice, priceCheck: "OK" },
            });
          }
          if (variant.status === "ORPHANED") {
            await tx.productVariant.update({ where: { id: variant.id }, data: { status: "DRAFT" } });
          }
        }
        summary.updatedVariations += 1;
      }
    }

    // Variasi yang hilang atau berganti nama -> ORPHANED (D-14), tidak bisa dibeli.
    const staleVariations = await tx.supplierVariation.findMany({
      where: { id: { notIn: [...seenVariationIds] }, syncStatus: "ACTIVE" },
      include: { productVariant: true },
    });
    for (const v of staleVariations) {
      await tx.supplierVariation.update({
        where: { id: v.id },
        data: { syncStatus: "ORPHANED" },
      });
      if (v.productVariant && v.productVariant.status !== "BLOCKED") {
        await tx.productVariant.update({
          where: { id: v.productVariant.id },
          data: { status: "ORPHANED" },
        });
      }
      summary.orphanedVariations += 1;
    }

    // Produk supplier yang hilang -> MISSING.
    const staleProducts = await tx.supplierProduct.findMany({
      where: { externalId: { notIn: [...seenProductIds] }, syncStatus: "ACTIVE" },
    });
    for (const p of staleProducts) {
      await tx.supplierProduct.update({
        where: { id: p.id },
        data: { syncStatus: "MISSING" },
      });
      summary.missingProducts += 1;
    }
  });

  return summary;
}
