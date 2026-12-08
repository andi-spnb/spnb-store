import "dotenv/config";
import { prisma } from "@/lib/prisma";
import { createSupplierAdapter } from "@/modules/supplier-adapter";

// Pemeriksaan stok: apakah angka di toko berasal dari sumber yang benar (API
// supplier) dan seberapa segar. Jalankan: npx tsx scripts/stock-audit.ts
//
// Yang dicetak:
//  - mode supplier dan apakah kunci API tersedia;
//  - sinkronisasi katalog terakhir dan umur data per variasi;
//  - jumlah varian tayang, habis, dan yang stoknya beda dengan sumber;
//  - sepuluh contoh stok: sumber -> tersimpan -> tampil di toko (setelah tahanan).

type Row = {
  product: string;
  variant: string;
  source: number | null;
  stored: number | null;
  held: number;
  shown: number;
};

async function main() {
  const mode = process.env.SUPPLIER_MODE ?? "mock";
  const hasKey = Boolean(process.env.PREMIUMISME_API_KEY);
  const baseUrl = process.env.PREMIUMISME_BASE_URL ?? "(tidak diisi)";

  console.log(`Mode supplier : ${mode}`);
  console.log(`Kunci API     : ${hasKey ? "terisi" : "KOSONG"}`);
  console.log(`Base URL API  : ${mode === "premiumisme" ? baseUrl : "(tidak dipakai)"}`);

  const lastRun = await prisma.syncRun.findFirst({ where: { type: "catalog" }, orderBy: { startedAt: "desc" } });
  if (!lastRun) {
    console.log("Sinkronisasi  : belum pernah jalan");
  } else {
    const ageMin = Math.round((Date.now() - lastRun.startedAt.getTime()) / 60000);
    console.log(`Sinkronisasi  : ${lastRun.status}, ${ageMin} menit lalu (${lastRun.startedAt.toISOString()})`);
    if (lastRun.summary) console.log(`Ringkasan     : ${JSON.stringify(lastRun.summary)}`);
  }

  const [totalVariants, liveVariants, orphans, missing, holdings] = await Promise.all([
    prisma.productVariant.count(),
    prisma.productVariant.count({ where: { status: "PUBLISHED" } }),
    prisma.supplierVariation.count({ where: { syncStatus: "ORPHANED" } }),
    prisma.supplierProduct.count({ where: { syncStatus: "MISSING" } }),
    prisma.stockHold.count({ where: { status: "ACTIVE" } }),
  ]);
  console.log(`Varian        : ${totalVariants} total, ${liveVariants} tayang, ${orphans} orphan, ${missing} produk supplier hilang, ${holdings} tahanan aktif`);

  // Bandingkan angka sumber dengan yang tersimpan. Dalam mode mock, sumbernya
  // berkas fixture, bukan API; selisih berarti pembelian yang sudah terpotong.
  const adapter = createSupplierAdapter();
  const rows: Row[] = [];
  try {
    const feed = await adapter.getProducts();
    const sourceStock = new Map<string, number>();
    for (const p of feed) for (const v of p.variasi) sourceStock.set(`${p.nama}|${v.nama}`, v.stok);

    const dbVariants = await prisma.productVariant.findMany({
      where: { status: "PUBLISHED" },
      include: { product: { select: { title: true } }, supplierVariation: { include: { supplierProduct: true } } },
      orderBy: [{ product: { title: "asc" } }, { sellPrice: "asc" }],
    });
    const activeHolds = await prisma.stockHold.groupBy({
      by: ["variantId"],
      where: { status: "ACTIVE" },
      _sum: { qty: true },
    });
    const heldByVariant = new Map(activeHolds.map((h) => [h.variantId, h._sum.qty ?? 0]));

    for (const v of dbVariants) {
      const sv = v.supplierVariation;
      const key = sv ? `${sv.supplierProduct.nameRaw}|${sv.nameRaw}` : "";
      const source = sv ? (sourceStock.get(key) ?? null) : null;
      const stored = sv ? sv.stockCache : v.manualStock;
      const held = heldByVariant.get(v.id) ?? 0;
      rows.push({
        product: v.product.title,
        variant: v.displayName,
        source,
        stored,
        held,
        shown: Math.max(0, (stored ?? 0) - held),
      });
    }
  } catch (error) {
    console.log(`Gagal membaca sumber stok: ${(error as Error).message}`);
  }

  const berbeda = rows.filter((r) => r.source !== null && r.stored !== null && r.source !== r.stored);
  const habis = rows.filter((r) => r.shown <= 0);
  console.log(`\nVarian tayang : ${rows.length}, habis: ${habis.length}, selisih dengan sumber: ${berbeda.length}`);
  if (berbeda.length) {
    console.log("Selisih wajar bila unitnya sudah terjual (stok mentah dikurangi saat pembayaran):");
    for (const r of berbeda.slice(0, 10)) {
      console.log(`  ${r.product} / ${r.variant}: sumber ${r.source}, tersimpan ${r.stored}, tahanan ${r.held}, tampil ${r.shown}`);
    }
  }

  console.log("\nContoh stok sumber -> tersimpan -> tampil:");
  for (const r of rows.slice(0, 10)) {
    console.log(
      `  ${r.product.padEnd(20)} ${r.variant.padEnd(18)} ${String(r.source ?? "-").padStart(5)} -> ${String(r.stored ?? "-").padStart(5)} -> ${String(r.shown).padStart(5)}`,
    );
  }

  if (mode !== "premiumisme") {
    console.log("\nCATATAN: mode masih mock. Angka di atas berasal dari berkas fixture, bukan API Premiumisme.");
  } else if (!hasKey) {
    console.log("\nCATATAN: mode premiumisme tetapi PREMIUMISME_API_KEY kosong; sinkronisasi akan gagal.");
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
