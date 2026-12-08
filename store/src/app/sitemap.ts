import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { absoluteUrl } from "@/lib/seo";

// Peta situs dinamis (D-82): halaman statis, produk tayang, dan artikel tayang.
// Halaman administratif, keranjang, checkout, dan halaman akun tidak dimasukkan.

export const dynamic = "force-dynamic";

const STATIC_ROUTES: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }[] = [
  { path: "/", priority: 1, changeFrequency: "daily" },
  { path: "/katalog", priority: 0.9, changeFrequency: "daily" },
  { path: "/makassar", priority: 0.9, changeFrequency: "weekly" },
  { path: "/artikel", priority: 0.7, changeFrequency: "weekly" },
  { path: "/faq", priority: 0.6, changeFrequency: "monthly" },
  { path: "/garansi", priority: 0.6, changeFrequency: "monthly" },
  { path: "/syarat-ketentuan", priority: 0.4, changeFrequency: "yearly" },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = STATIC_ROUTES.map((r) => ({
    url: absoluteUrl(r.path),
    lastModified: now,
    changeFrequency: r.changeFrequency,
    priority: r.priority,
  }));

  try {
    const [products, articles] = await Promise.all([
      prisma.product.findMany({
        where: { status: "PUBLISHED" }, // varian sudah difilter di halaman produk
        select: { slug: true, updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 500,
      }),
      prisma.article.findMany({
        where: { status: "PUBLISHED", publishedAt: { lte: now } },
        select: { slug: true, updatedAt: true },
        orderBy: { publishedAt: "desc" },
        take: 500,
      }),
    ]);

    for (const p of products) {
      entries.push({
        url: absoluteUrl(`/p/${p.slug}`),
        lastModified: p.updatedAt,
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }
    for (const a of articles) {
      entries.push({
        url: absoluteUrl(`/artikel/${a.slug}`),
        lastModified: a.updatedAt,
        changeFrequency: "monthly",
        priority: 0.6,
      });
    }
  } catch {
    // Database tidak tersedia: tetap kirim halaman statis.
  }

  return entries;
}
