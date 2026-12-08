import type { Metadata, Viewport } from "next";
import "./globals.css";
import { CartProvider } from "@/components/CartProvider";
import { SessionProvider } from "@/components/SessionProvider";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BottomNav from "@/components/BottomNav";
import { JsonLd } from "@/components/JsonLd";
import { getSiteSettings, SETTING_KEYS, SETTINGS_DEFAULTS } from "@/lib/settings";
import { SITE_URL, storeSchema, websiteSchema } from "@/lib/seo";
import { prisma } from "@/lib/prisma";

// Metadata global dibaca dari app_settings (/admin/konten), dengan nilai
// bawaan di src/lib/settings.ts agar halaman tetap tampil bila DB bermasalah.
// Semua halaman dirender per permintaan: stok, harga, dan konten berubah
// kapan saja, dan build image tidak boleh bergantung pada database (deploy VPS).
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  const image = settings.ogImage.startsWith("http") ? settings.ogImage : `${SITE_URL}${settings.ogImage}`;
  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: `${settings.siteName} — ${settings.tagline}`,
      template: `%s — ${settings.siteName}`,
    },
    description: settings.description,
    keywords: settings.keywords,
    applicationName: settings.siteName,
    authors: [{ name: "SPNB DIGITAL", url: "https://spnbdigital.id" }],
    creator: "SPNB DIGITAL",
    publisher: "SPNB DIGITAL",
    alternates: { canonical: "/" },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
    },
    openGraph: {
      type: "website",
      url: SITE_URL,
      siteName: settings.siteName,
      title: `${settings.siteName} — ${settings.tagline}`,
      description: settings.description,
      locale: "id_ID",
      images: [{ url: image, width: 1200, height: 630, alt: `${settings.siteName} — ${settings.tagline}` }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${settings.siteName} — ${settings.tagline}`,
      description: settings.description,
      images: [image],
    },
    category: "shopping",
    formatDetection: { telephone: false, address: false, email: false },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#071620" },
    { media: "(prefers-color-scheme: light)", color: "#eaf4fb" },
  ],
  colorScheme: "dark light",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSiteSettings();
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('spnb-theme')==='morning'){document.documentElement.classList.add('morning')}}catch(e){}" }} />
      </head>
      <body className="pb-16 md:pb-0" suppressHydrationWarning>
        <JsonLd data={storeSchema(settings)} />
        <JsonLd data={websiteSchema(settings)} />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-btn focus:px-5 focus:py-3 focus:text-[13px] focus:font-bold focus:text-btn-fg"
        >
          Lewati ke konten
        </a>
        <SessionProvider>
          <CartProvider>
            <Header />
            <main id="main">{children}</main>
            <Footer />
            <BottomNav />
          </CartProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
