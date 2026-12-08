import "dotenv/config";
import { readFileSync } from "node:fs";
import { prisma } from "@/lib/prisma";

// Aktifkan seluruh produk supplier dan isi kontennya dari SNK yang sudah
// dipublikasikan di snk.spnbdigital.id (salinan datanya ada di
// ../snk-products.json pada repo VPS ini). Aturan:
//  - produk BLOCKED tidak disentuh (D-35: Email Fresh, DANA Fresh, GSuite
//    Payment, Getcontact);
//  - nama supplier tidak boleh muncul (D-21/D-68), teks SNK dibersihkan lebih
//    dulu;
//  - varian DRAFT dipublikasikan agar produk benar-benar bisa dibeli, varian
//    BLOCKED dibiarkan;
//  - jalankan dengan --apply untuk menulis, tanpa itu hanya ringkasan.

type Snk = {
  id: string;
  title: string;
  category: string;
  detailProduk: string[];
  daftarAkun: string[];
  benefitItems: string[];
  caraAktivasi: string[];
  ketentuan: string[];
  garansi: string[];
};

const APPLY = process.argv.includes("--apply");

// Slug produk di toko yang berbeda dari id SNK.
const ALIAS: Record<string, string> = {
  "email-fresh": "gmail-fresh",
  "dana-fresh": "dana",
  "meitu-vip": "meitu",
  "youtube-premium": "youtube",
};

// Kategori SNK -> kategori toko. Kategori yang belum ada dibuat saat apply.
const CATEGORY_BY_SNK: Record<string, { slug: string; name: string; sort: number }> = {
  "Video & Streaming": { slug: "streaming", name: "Streaming", sort: 1 },
  Musik: { slug: "musik", name: "Musik", sort: 6 },
  "Desain & Kreatif": { slug: "desain", name: "Desain", sort: 2 },
  Produktivitas: { slug: "produktivitas", name: "Produktivitas", sort: 4 },
  "Kecerdasan Buatan": { slug: "ai", name: "AI", sort: 3 },
  "VPN & Keamanan": { slug: "vpn-keamanan", name: "VPN & Keamanan", sort: 8 },
  "Layanan Dasar": { slug: "lainnya", name: "Lainnya", sort: 999 },
  "Dompet Digital": { slug: "lainnya", name: "Lainnya", sort: 999 },
};

// Penyesuaian per produk ketika kategori SNK terlalu lebar.
const CATEGORY_OVERRIDE: Record<string, string> = {
  "capcut-individual": "editing",
  "capcut-team": "editing",
  "alight-motion": "editing",
  "wink": "editing",
  "meitu-vip": "editing",
  "picsart": "editing",
  "duolingo": "pendidikan",
};

const clean = (text: string) =>
  text
    // Nama supplier tidak pernah tampil ke pembeli (D-68).
    .replace(/premiumisme/gi, "SPNB")
    .replace(/\s+/g, " ")
    .trim();

const bullets = (items: string[]) => items.map(clean).filter(Boolean).map((t) => `- ${t}`).join("\n");

function buildSummary(snk: Snk): string {
  const benefit = snk.benefitItems.map(clean).filter(Boolean);
  const detail = snk.detailProduk.map(clean).filter(Boolean);
  const text = benefit[0] ?? detail[0] ?? "";
  return text.length > 180 ? `${text.slice(0, 177).trimEnd()}…` : text;
}

function buildDescription(snk: Snk): string {
  const blocks: string[] = [];
  const benefit = snk.benefitItems.map(clean).filter(Boolean);
  const detail = snk.detailProduk.map(clean).filter(Boolean);
  const ketentuan = snk.ketentuan.map(clean).filter(Boolean);

  if (benefit.length) blocks.push(`## Keunggulan\n${bullets(benefit)}`);
  if (detail.length) blocks.push(`## Detail produk\n${bullets(detail)}`);
  if (ketentuan.length) blocks.push(`## Ketentuan penggunaan\n${bullets(ketentuan)}`);
  return blocks.join("\n\n");
}

function buildGuide(snk: Snk): string {
  return snk.caraAktivasi.map(clean).filter(Boolean).map((t, i) => `${i + 1}. ${t}`).join("\n");
}

function buildWarranty(snk: Snk): string {
  return bullets(snk.garansi);
}

async function ensureCategories() {
  const bySlug = new Map<string, string>();
  const existing = await prisma.category.findMany({ select: { id: true, slug: true } });
  for (const c of existing) bySlug.set(c.slug, c.id);

  for (const { slug, name, sort } of Object.values(CATEGORY_BY_SNK)) {
    if (bySlug.has(slug)) continue;
    const created = await prisma.category.create({ data: { slug, name, sort } });
    bySlug.set(slug, created.id);
  }
  return bySlug;
}

async function main() {
  const snkPath = process.env.SNK_PRODUCTS_PATH ?? "../snk-products.json";
  const raw = JSON.parse(readFileSync(snkPath, "utf8")) as Snk[];
  const snkById = new Map(raw.map((s) => [s.id, s]));
  const categoryIdBySlug = await ensureCategories();

  const products = await prisma.product.findMany({
    orderBy: { title: "asc" },
    include: { variants: { select: { id: true, status: true } } },
  });

  const rows: string[] = [];
  let updated = 0;
  let planned = 0;
  let skippedBlocked = 0;
  let noSnk = 0;
  let variantsPublished = 0;

  for (const product of products) {
    if (product.status === "BLOCKED") {
      skippedBlocked += 1;
      rows.push(`LEWATI (blocked)  ${product.slug}`);
      continue;
    }

    const snk = snkById.get(ALIAS[product.slug] ?? product.slug);
    if (!snk) {
      // Tidak ada SNK: konten dan status dibiarkan apa adanya. Produk seperti ini
      // tidak bisa dipublikasikan tanpa teks (checklist publikasi menolak konten kosong).
      noSnk += 1;
      rows.push(`TANPA SNK          ${product.slug} -> tetap ${product.status}, tidak diubah`);
      continue;
    }

    const categorySlug = CATEGORY_OVERRIDE[product.slug] ?? CATEGORY_BY_SNK[snk.category]?.slug ?? "lainnya";
    const categoryId = categoryIdBySlug.get(categorySlug);
    if (!categoryId) {
      rows.push(`GAGAL (kategori)   ${product.slug}: ${snk.category} tidak dikenal`);
      continue;
    }

    const content = {
      summary: buildSummary(snk),
      description: buildDescription(snk),
      usageGuide: buildGuide(snk),
      warrantyText: buildWarranty(snk),
    };

    const missing = Object.entries(content).filter(([, v]) => !v);
    if (missing.length) {
      rows.push(`GAGAL (konten)     ${product.slug}: ${missing.map(([k]) => k).join(", ")} kosong`);
      continue;
    }

    planned += 1;
    rows.push(
      `SIAP               ${product.slug} -> PUBLISHED (${categorySlug}), ${product.variants.filter((v) => v.status === "DRAFT").length} varian DRAFT jadi PUBLISHED`,
    );

    if (!APPLY) continue;

    await prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id: product.id },
        data: { ...content, status: "PUBLISHED", blockedReason: null, categoryId },
      });
      const res = await tx.productVariant.updateMany({
        where: { productId: product.id, status: "DRAFT" },
        data: { status: "PUBLISHED" },
      });
      variantsPublished += res.count;
      await tx.auditLog.create({
        data: {
          actorId: null,
          action: "PRODUCT_STATUS",
          entityType: "product",
          entityId: product.id,
          before: { status: product.status },
          after: { status: "PUBLISHED", contentSource: "snk", variantsPublished: res.count },
        },
      });
    });
    updated += 1;
  }

  console.log(rows.join("\n"));
  console.log(
    `\n${APPLY ? "DITERAPKAN" : "RENCANA"}: ${APPLY ? updated : planned}/${products.length} produk diperbarui, ${variantsPublished} varian dipublikasikan, ${skippedBlocked} produk blocked dilewati, ${noSnk} produk tanpa SNK.`,
  );
  if (!APPLY) console.log("Jalankan ulang dengan --apply untuk menulis ke database.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
