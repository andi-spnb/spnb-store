import { prisma } from "./prisma";
import { availableStock, heldQtyMap } from "@/modules/stock/holds";

// Katalog pelanggan dari database: hanya produk PUBLISHED dengan varian
// PUBLISHED milik dirinya sendiri (D-08). Produk manual (deliveryType MANUAL)
// dan produk supplier (AUTO) tampil dengan bentuk yang sama di UI.

export type StoreVariant = {
  id: string;
  label: string;
  duration: string;
  price: number;
  stock: number;
  maxQty: number;
};

/** Detail halaman produk: menambah teks panjang yang hanya dipakai di /p/[slug]. */
export type StoreProductDetail = StoreProduct & {
  description: string;
  usageGuide: string;
  warrantyText: string;
};

export type StoreProduct = {
  id: string;
  slug: string;
  title: string;
  category: string;
  summary: string;
  imageUrl: string | null;
  deliveryType: string;
  warrantyDays: number | null;
  variants: StoreVariant[];
  stock: number;
  minPrice: number | null;
};

type DbProduct = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  media: { filePath: string }[];
  deliveryType: string;
  warrantyDays: number | null;
  category: { name: string };
  variants: {
    id: string;
    displayName: string;
    durationLabel: string;
    sellPrice: number;
    manualStock: number | null;
    maxQtyPerOrder: number;
    supplierVariation: { stockCache: number } | null;
  }[];
};

const include = {
  category: { select: { name: true } },
  media: { select: { filePath: true, sort: true }, orderBy: { sort: "asc" as const }, take: 1 },
  variants: {
    where: { status: "PUBLISHED" as const, priceCheck: "OK" as const },
    orderBy: { sellPrice: "asc" as const },
    select: {
      id: true,
      displayName: true,
      durationLabel: true,
      sellPrice: true,
      manualStock: true,
      maxQtyPerOrder: true,
      supplierVariation: { select: { stockCache: true } },
    },
  },
};

function toStoreProduct(p: DbProduct, held: Map<string, number> = new Map()): StoreProduct {
  const variants: StoreVariant[] = p.variants.map((v) => ({
    id: v.id,
    label: `${v.durationLabel} · ${v.displayName}`.replace(/^ · | · $/g, ""),
    duration: v.durationLabel,
    price: v.sellPrice,
    stock: availableStock(v, held.get(v.id) ?? 0),
    maxQty: v.maxQtyPerOrder,
  }));
  const inStock = variants.filter((v) => v.stock > 0);
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    category: p.category.name,
    summary: p.summary,
    imageUrl: p.media?.[0] ? `/api/media/${p.media[0].filePath}` : null,
    deliveryType: p.deliveryType,
    warrantyDays: p.warrantyDays,
    variants,
    stock: variants.reduce((n, v) => n + v.stock, 0),
    minPrice: (inStock.length ? inStock : variants)[0]?.price ?? null,
  };
}

export async function getPublishedProducts(opts?: {
  q?: string;
  category?: string;
  sort?: "populer" | "murah" | "mahal";
  page?: number;
  perPage?: number;
}): Promise<{ products: StoreProduct[]; total: number }> {
  const { q, category, sort = "populer", page = 1, perPage = 24 } = opts ?? {};
  const where = {
    status: "PUBLISHED" as const,
    ...(category ? { category: { name: category } } : {}),
    ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" as const } }, { summary: { contains: q, mode: "insensitive" as const } }] } : {}),
    variants: { some: { status: "PUBLISHED" as const, priceCheck: "OK" as const } },
  };

  const [total, rows] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      include,
      orderBy: sort === "populer" ? [{ sort: "asc" as const }, { createdAt: "desc" as const }] : undefined,
      skip: (page - 1) * perPage,
      take: perPage,
    }),
  ]);

  const held = await heldQtyMap(rows.flatMap((p) => p.variants.map((v) => v.id)));
  const products = rows.map((p) => toStoreProduct(p as DbProduct, held));
  if (sort === "murah") products.sort((a, b) => (a.minPrice ?? Infinity) - (b.minPrice ?? Infinity));
  if (sort === "mahal") products.sort((a, b) => (b.minPrice ?? -1) - (a.minPrice ?? -1));
  return { products, total };
}

export async function getProductBySlug(slug: string): Promise<StoreProductDetail | null> {
  const product = await prisma.product.findFirst({
    where: { slug, status: "PUBLISHED" },
    include,
  });
  if (!product) return null;
  const held = await heldQtyMap(product.variants.map((v) => v.id));
  const base = toStoreProduct(product as DbProduct, held);
  return {
    ...base,
    description: product.description ?? "",
    usageGuide: product.usageGuide ?? "",
    warrantyText: product.warrantyText ?? "",
  };
}

export async function getFeaturedProducts(limit = 4): Promise<StoreProduct[]> {
  const rows = await prisma.product.findMany({
    where: { status: "PUBLISHED", variants: { some: { status: "PUBLISHED", priceCheck: "OK" } } },
    include,
    orderBy: [{ sort: "asc" }, { createdAt: "desc" }],
    take: limit,
  });
  const held = await heldQtyMap(rows.flatMap((p) => p.variants.map((v) => v.id)));
  return rows.map((p) => toStoreProduct(p as DbProduct, held));
}

/** Kategori beserta jumlah produk terbit (untuk chip filter). */
export async function getPublishedCategories(): Promise<{ name: string; count: number }[]> {
  const rows = await prisma.category.findMany({
    orderBy: { sort: "asc" },
    include: {
      _count: { select: { products: { where: { status: "PUBLISHED" } } } },
    },
  });
  return rows.map((c) => ({ name: c.name, count: c._count.products })).filter((c) => c.count > 0);
}

/** Peta varian terbit untuk tampilan keranjang tamu (tanpa login). */
export async function getPublishedVariantLookup() {
  const rows = await prisma.productVariant.findMany({
    where: { status: "PUBLISHED", priceCheck: "OK", product: { status: "PUBLISHED" } },
    select: {
      id: true,
      displayName: true,
      durationLabel: true,
      sellPrice: true,
      manualStock: true,
      maxQtyPerOrder: true,
      supplierVariation: { select: { stockCache: true } },
      product: { select: { title: true, slug: true } },
    },
  });
  const held = await heldQtyMap(rows.map((v) => v.id));
  return rows.map((v) => ({
    id: v.id,
    title: v.product.title,
    slug: v.product.slug,
    label: `${v.durationLabel} · ${v.displayName}`.replace(/^ · | · $/g, ""),
    price: v.sellPrice,
    stock: availableStock(v, held.get(v.id) ?? 0),
    maxQty: v.maxQtyPerOrder,
  }));
}
