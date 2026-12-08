import { prisma } from "@/lib/prisma";

export type StoreBanner = {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  imageUrl: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
};

/** Banner yang tampil di beranda: ACTIVE dan berada di dalam jadwal. */
export async function getActiveBanners(): Promise<StoreBanner[]> {
  const now = new Date();
  const rows = await prisma.banner.findMany({
    where: {
      status: "ACTIVE",
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
      ],
    },
    orderBy: [{ sort: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      title: true,
      subtitle: true,
      badge: true,
      imageUrl: true,
      ctaLabel: true,
      ctaHref: true,
    },
  });
  return rows;
}
