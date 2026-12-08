import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

// Aturan crawler (D-82). Halaman transaksi dan panel admin ditutup, sisanya
// terbuka penuh agar produk dan artikel bisa diindeks.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/admin/", "/api/", "/keranjang", "/checkout", "/pesan/", "/pesanan", "/masuk", "/daftar", "/lupa-password", "/reset-password"],
      },
      { userAgent: "GPTBot", allow: "/", disallow: ["/admin", "/api/"] },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
