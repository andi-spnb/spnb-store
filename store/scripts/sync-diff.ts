import "dotenv/config";
import { prisma } from "@/lib/prisma";
import { createSupplierAdapter } from "@/modules/supplier-adapter";
import { computeSellPrice } from "@/lib/pricing";
import { BLOCKED_SUPPLIER_IDS } from "@/modules/catalog-sync/config";

// Selisih katalog: API supplier vs database, TANPA menulis apa pun.
//   npx tsx scripts/sync-diff.ts
//
// Menampilkan produk/variasi baru, variasi yang hilang, perubahan harga modal
// beserta harga jual barunya, serta produk yang diblokir (D-35).

type Change = { kind: string; product: string; detail: string };

async function main() {
  const adapter = createSupplierAdapter();
  console.log(`Adapter: ${adapter.name}`);

  const feed = await adapter.getProducts();
  console.log(`Produk dari API: ${feed.length}, variasi: ${feed.reduce((n, p) => n + p.variasi.length, 0)}`);

  const supplierProducts = await prisma.supplierProduct.findMany({
    include: { variations: { include: { productVariant: true } } },
  });
  const byExternalId = new Map(supplierProducts.map((p) => [p.externalId, p]));

  const changes: Change[] = [];
  let sameStock = 0;
  let stockChanged = 0;
  let blockedTouched = 0;

  for (const product of feed) {
    const existing = byExternalId.get(product.id);
    const blocked = BLOCKED_SUPPLIER_IDS.has(product.id);

    if (!existing) {
      changes.push({
        kind: blocked ? "PRODUK BARU (BLOCKED)" : "PRODUK BARU",
        product: product.nama,
        detail: `${product.variasi.length} variasi`,
      });
      continue;
    }

    const dbVariations = new Map(existing.variations.map((v) => [v.nameRaw, v]));
    const seen = new Set<string>();

    for (const variation of product.variasi) {
      seen.add(variation.nama);
      const db = dbVariations.get(variation.nama);

      if (!db) {
        changes.push({
          kind: "VARIASI BARU",
          product: product.nama,
          detail: `${variation.nama} | modal Rp${variation.harga} -> jual Rp${computeSellPrice(variation.harga).sellPrice}`,
        });
        continue;
      }

      if (db.cost !== variation.harga) {
        const before = db.productVariant?.sellPrice;
        const after = computeSellPrice(variation.harga, db.productVariant?.markupOverrideMode
          ? { mode: db.productVariant.markupOverrideMode, value: db.productVariant.markupOverrideValue ?? 0 }
          : null);
        changes.push({
          kind: "HARGA MODAL BERUBAH",
          product: product.nama,
          detail: `${variation.nama} | modal Rp${db.cost} -> Rp${variation.harga} | jual ${before ? `Rp${before} -> ` : ""}Rp${after.sellPrice}${after.priceCheck === "BELOW_MARGIN" ? " (BELOW_MARGIN)" : ""}`,
        });
      }

      if (db.stockCache !== variation.stok) stockChanged += 1;
      else sameStock += 1;
    }

    for (const db of existing.variations) {
      if (seen.has(db.nameRaw)) continue;
      changes.push({
        kind: "VARIASI HILANG",
        product: product.nama,
        detail: `${db.nameRaw} (akan jadi ORPHANED, tidak bisa dibeli)`,
      });
    }
  }

  const apiIds = new Set(feed.map((p) => p.id));
  for (const db of supplierProducts) {
    if (apiIds.has(db.externalId)) continue;
    changes.push({ kind: "PRODUK HILANG", product: db.nameRaw, detail: `external_id ${db.externalId}, akan jadi MISSING` });
  }

  if (BLOCKED_SUPPLIER_IDS.size) {
    blockedTouched = feed.filter((p) => BLOCKED_SUPPLIER_IDS.has(p.id)).length;
  }

  const grouped = new Map<string, Change[]>();
  for (const change of changes) {
    const list = grouped.get(change.kind) ?? [];
    list.push(change);
    grouped.set(change.kind, list);
  }

  console.log(`\nStok: ${stockChanged} variasi berubah, ${sameStock} sama.`);
  console.log(`Produk diblokir pada daftar API: ${blockedTouched}`);

  if (!changes.length) {
    console.log("\nTidak ada perubahan struktur atau harga.");
    return;
  }

  console.log("");
  for (const [kind, list] of grouped) {
    console.log(`### ${kind} (${list.length})`);
    for (const change of list.slice(0, 25)) {
      console.log(`  ${change.product.padEnd(22)} ${change.detail}`);
    }
    if (list.length > 25) console.log(`  … dan ${list.length - 25} lagi`);
    console.log("");
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
