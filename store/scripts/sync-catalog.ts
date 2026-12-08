import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { createSupplierAdapter } from "../src/modules/supplier-adapter";
import { runCatalogSync } from "../src/modules/catalog-sync/sync";

// CLI sinkronisasi katalog: npm run sync
// Mode adapter dari SUPPLIER_MODE (mock | premiumisme), default mock.

async function main() {
const adapter = createSupplierAdapter();
console.log(`Sinkronisasi katalog via adapter: ${adapter.name}`);

try {
  const summary = await runCatalogSync(prisma, adapter);
  console.log(
    [
      `produk dilihat: ${summary.productsSeen}`,
      `produk baru: ${summary.newProducts}`,
      `variasi baru: ${summary.newVariations}`,
      `variasi diperbarui: ${summary.updatedVariations}`,
      `variasi orphaned: ${summary.orphanedVariations}`,
      `produk hilang: ${summary.missingProducts}`,
      `perubahan modal: ${summary.costChanges}`,
      `di bawah margin: ${summary.belowMargin}`,
      `produk diblokir: ${summary.blockedProducts}`,
    ].join("\n"),
  );
  if (summary.warnings.length) console.log("Peringatan:\n- " + summary.warnings.join("\n- "));
} catch (error) {
  console.error("Sinkronisasi gagal:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
}

main();
