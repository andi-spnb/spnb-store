import type { Metadata } from "next";
import type { SiteSettings } from "@/lib/settings";

// SEO bersama: URL kanonis, metadata dasar, dan schema.org (D-82).

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://store.spnbdigital.id").replace(/\/+$/, "");

export function absoluteUrl(path = "/"): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

export function absoluteImage(src: string | null | undefined): string | undefined {
  if (!src) return undefined;
  if (src.startsWith("http")) return src;
  return `${SITE_URL}${src.startsWith("/") ? src : `/${src}`}`;
}

/** Metadata halaman: judul, deskripsi, kanonis, Open Graph, Twitter, robots. */
export function pageMetadata(opts: {
  settings: SiteSettings;
  title?: string;
  description?: string;
  path: string;
  keywords?: string[];
  image?: string | null;
  index?: boolean;
  type?: "website" | "article" | "product";
}): Metadata {
  const { settings, title, description, path, index = true, type = "website" } = opts;
  const desc = description ?? settings.description;
  const keywords = [...(opts.keywords ?? []), ...settings.keywords];
  const image = absoluteImage(opts.image ?? settings.ogImage);
  const url = absoluteUrl(path);

  return {
    ...(title ? { title } : {}),
    description: desc,
    keywords: [...new Set(keywords)],
    alternates: { canonical: url },
    robots: index
      ? { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } }
      : { index: false, follow: true },
    openGraph: {
      type: type === "product" ? "website" : type,
      url,
      title: title ? `${title} — ${settings.siteName}` : `${settings.siteName} — ${settings.tagline}`,
      description: desc,
      siteName: settings.siteName,
      locale: "id_ID",
      ...(image ? { images: [{ url: image, width: 1200, height: 630, alt: settings.siteName }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: title ? `${title} — ${settings.siteName}` : `${settings.siteName} — ${settings.tagline}`,
      description: desc,
      ...(image ? { images: [image] } : {}),
    },
  };
}

/** Schema toko: dipakai global di layout dan di halaman lokal. */
export function storeSchema(settings: SiteSettings) {
  return {
    "@context": "https://schema.org",
    "@type": ["Store", "LocalBusiness"],
    "@id": `${SITE_URL}/#store`,
    name: settings.siteName,
    alternateName: "SPNB DIGITAL",
    slogan: settings.tagline,
    description: settings.description,
    url: SITE_URL,
    image: absoluteImage(settings.ogImage),
    logo: absoluteImage("/assets/logo.png"),
    priceRange: "Rp",
    currenciesAccepted: "IDR",
    paymentAccepted: "QRIS, e-wallet, mobile banking",
    address: {
      "@type": "PostalAddress",
      addressLocality: settings.city,
      addressRegion: settings.region,
      addressCountry: "ID",
    },
    areaServed: [
      { "@type": "City", name: settings.city },
      { "@type": "Country", name: "Indonesia" },
    ],
    contactPoint: [
      {
        "@type": "ContactPoint",
        telephone: `+${settings.whatsapp}`,
        contactType: "customer support",
        hoursAvailable: settings.supportHours,
        availableLanguage: ["id"],
        areaServed: "ID",
      },
    ],
    sameAs: [`https://wa.me/${settings.whatsapp}`, "https://spnbdigital.id"],
  };
}

export function websiteSchema(settings: SiteSettings) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    url: SITE_URL,
    name: settings.siteName,
    inLanguage: "id-ID",
    description: settings.description,
    publisher: { "@id": `${SITE_URL}/#store` },
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/katalog?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

export function breadcrumbSchema(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function faqSchema(items: { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };
}

/** Produk: harga terendah varian tayang dipakai sebagai `lowPrice`. */
export function productSchema(input: {
  settings: SiteSettings;
  slug: string;
  title: string;
  summary: string;
  category: string;
  brand?: string;
  price: number;
  maxPrice?: number;
  inStock: boolean;
  warrantyDays?: number | null;
  ratingCount?: number;
}) {
  const url = absoluteUrl(`/p/${input.slug}`);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: input.title,
    description: input.summary,
    url,
    image: absoluteImage(input.settings.ogImage),
    category: input.category,
    ...(input.brand ? { brand: { "@type": "Brand", name: input.brand } } : {}),
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "IDR",
      lowPrice: input.price,
      ...(input.maxPrice ? { highPrice: input.maxPrice } : {}),
      offerCount: input.maxPrice && input.price !== input.maxPrice ? 2 : 1,
      availability: input.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url,
      seller: { "@id": `${SITE_URL}/#store` },
      ...(input.warrantyDays ? { itemCondition: "https://schema.org/NewCondition" } : {}),
    },
  };
}

export function articleSchema(input: {
  slug: string;
  title: string;
  excerpt: string;
  coverUrl: string | null;
  publishedAt: Date;
  updatedAt: Date;
  tag: string;
  authorName: string | null;
  settings: SiteSettings;
}) {
  const url = absoluteUrl(`/artikel/${input.slug}`);
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: input.title,
    description: input.excerpt,
    datePublished: input.publishedAt.toISOString(),
    dateModified: input.updatedAt.toISOString(),
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    inLanguage: "id-ID",
    image: absoluteImage(input.coverUrl ?? input.settings.ogImage),
    ...(input.tag ? { articleSection: input.tag } : {}),
    author: input.authorName
      ? { "@type": "Person", name: input.authorName }
      : { "@id": `${SITE_URL}/#store` },
    publisher: { "@id": `${SITE_URL}/#store` },
    isPartOf: { "@id": `${SITE_URL}/#website` },
  };
}
