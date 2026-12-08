import { cache } from "react";
import { prisma } from "@/lib/prisma";

// Identitas toko untuk metadata dan schema.org (D-82). Nilai disimpan di
// app_settings dan bisa diubah admin lewat /admin/konten. Bila database tidak
// bisa dibaca, dipakai nilai bawaan supaya halaman tetap tampil.

export type SiteSettings = {
  siteName: string;
  tagline: string;
  description: string;
  keywords: string[];
  ogImage: string;
  city: string;
  region: string;
  whatsapp: string;
  supportHours: string;
};

export const SETTING_KEYS = {
  siteName: "site_name",
  tagline: "site_tagline",
  description: "seo_description",
  keywords: "seo_keywords",
  ogImage: "seo_og_image",
  city: "store_city",
  region: "store_region",
  whatsapp: "support_whatsapp",
  supportHours: "support_hours",
} as const;

export const SETTINGS_DEFAULTS: SiteSettings = {
  siteName: "SPNB STORE",
  tagline: "Produk digital premium, harga mahasiswa",
  description:
    "SPNB STORE menyediakan produk digital berkualitas premium dengan harga terjangkau. Akses mudah ke Netflix, Spotify, dan layanan digital lainnya dengan pelayanan terpercaya.",
  keywords: [
    "akun premium murah",
    "netflix murah makassar",
    "spotify premium murah",
    "canva pro murah",
    "akun premium mahasiswa",
    "langganan digital murah",
    "spnb store",
  ],
  ogImage: "/assets/og.png",
  city: "Makassar",
  region: "Sulawesi Selatan",
  whatsapp: "628557573123",
  supportHours: "09.00 - 22.00 WITA",
};

function asText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number") return String(value);
  return "";
}

/** Baca seluruh pengaturan situs sekali per request. */
export const getSiteSettings = cache(async (): Promise<SiteSettings> => {
  try {
    const rows = await prisma.appSetting.findMany({
      where: { key: { in: Object.values(SETTING_KEYS) } },
    });
    const map = new Map(rows.map((r) => [r.key, r.value]));
    const read = (key: string, fallback: string) => asText(map.get(key)) || fallback;

    const keywordsRaw = map.get(SETTING_KEYS.keywords);
    const keywords = Array.isArray(keywordsRaw)
      ? keywordsRaw.map((k) => asText(k)).filter(Boolean)
      : asText(keywordsRaw)
          .split(",")
          .map((k) => k.trim())
          .filter(Boolean);

    return {
      siteName: read(SETTING_KEYS.siteName, SETTINGS_DEFAULTS.siteName),
      tagline: read(SETTING_KEYS.tagline, SETTINGS_DEFAULTS.tagline),
      description: read(SETTING_KEYS.description, SETTINGS_DEFAULTS.description),
      keywords: keywords.length ? keywords : SETTINGS_DEFAULTS.keywords,
      ogImage: read(SETTING_KEYS.ogImage, SETTINGS_DEFAULTS.ogImage),
      city: read(SETTING_KEYS.city, SETTINGS_DEFAULTS.city),
      region: read(SETTING_KEYS.region, SETTINGS_DEFAULTS.region),
      whatsapp: read(SETTING_KEYS.whatsapp, SETTINGS_DEFAULTS.whatsapp),
      supportHours: read(SETTING_KEYS.supportHours, SETTINGS_DEFAULTS.supportHours),
    };
  } catch {
    return SETTINGS_DEFAULTS;
  }
});

/** FAQ tayang, urut sesuai kolom sort. */
export const getActiveFaqs = cache(async () => {
  try {
    return await prisma.faq.findMany({
      where: { status: "ACTIVE" },
      orderBy: [{ sort: "asc" }, { createdAt: "asc" }],
      select: { id: true, question: true, answer: true },
    });
  } catch {
    return [];
  }
});
