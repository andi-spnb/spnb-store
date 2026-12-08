import { prisma } from "@/lib/prisma";

// Artikel/berita toko (D-80). Hanya PUBLISHED yang tayang; draf dan arsip tetap
// tersimpan untuk admin. Konten disimpan sebagai teks dengan penanda ringan
// (## judul, - daftar, **tebal**, [tautan](url)) dan dirender oleh
// `src/lib/article-format.ts` tanpa HTML mentah.

export type StoreArticle = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  tag: string;
  coverUrl: string | null;
  publishedAt: Date;
  authorName: string | null;
  readingMinutes: number;
};

const CARD_FIELDS = {
  id: true,
  slug: true,
  title: true,
  excerpt: true,
  tag: true,
  coverUrl: true,
  publishedAt: true,
  content: true,
  author: { select: { name: true } },
} as const;

function toCard(row: {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  tag: string;
  coverUrl: string | null;
  publishedAt: Date | null;
  content: string;
  author: { name: string } | null;
}): StoreArticle {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    tag: row.tag,
    coverUrl: row.coverUrl,
    publishedAt: row.publishedAt ?? new Date(0),
    authorName: row.author?.name ?? null,
    readingMinutes: estimateReadingMinutes(row.content),
  };
}

/** Perkiraan waktu baca: 200 kata per menit, minimal 1 menit. */
export function estimateReadingMinutes(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export async function getPublishedArticles(opts?: {
  tag?: string;
  page?: number;
  perPage?: number;
}): Promise<{ articles: StoreArticle[]; total: number; tags: { tag: string; count: number }[] }> {
  const { tag, page = 1, perPage = 9 } = opts ?? {};
  const where = {
    status: "PUBLISHED" as const,
    publishedAt: { lte: new Date() },
    ...(tag ? { tag } : {}),
  };

  const [total, rows, tagRows] = await Promise.all([
    prisma.article.count({ where }),
    prisma.article.findMany({
      where,
      orderBy: { publishedAt: "desc" },
      skip: (page - 1) * perPage,
      take: perPage,
      select: CARD_FIELDS,
    }),
    prisma.article.groupBy({
      by: ["tag"],
      where: { status: "PUBLISHED", publishedAt: { lte: new Date() }, tag: { not: "" } },
      _count: { _all: true },
    }),
  ]);

  return {
    articles: rows.map(toCard),
    total,
    tags: tagRows
      .map((r) => ({ tag: r.tag, count: r._count._all }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag)),
  };
}

export async function getArticleBySlug(slug: string) {
  const row = await prisma.article.findFirst({
    where: { slug, status: "PUBLISHED", publishedAt: { lte: new Date() } },
    select: { ...CARD_FIELDS, content: true, updatedAt: true },
  });
  if (!row) return null;
  return { ...toCard(row), content: row.content, updatedAt: row.updatedAt };
}

/** Artikel terbaru untuk beranda dan "artikel lain" di halaman detail. */
export async function getLatestArticles(limit = 3, excludeId?: string): Promise<StoreArticle[]> {
  const rows = await prisma.article.findMany({
    where: {
      status: "PUBLISHED",
      publishedAt: { lte: new Date() },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    orderBy: { publishedAt: "desc" },
    take: limit,
    select: CARD_FIELDS,
  });
  return rows.map(toCard);
}
