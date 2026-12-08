import Link from "next/link";
import type { Metadata } from "next";
import { getPublishedCategories, getPublishedProducts } from "@/lib/catalog";
import { JsonLd } from "@/components/JsonLd";
import { getSiteSettings } from "@/lib/settings";
import { absoluteUrl, breadcrumbSchema, pageMetadata } from "@/lib/seo";
import { ProductCard } from "@/components/ProductCard";
import { MobileSearch } from "@/components/Header";
import { CategoryChips } from "@/components/CategoryChips";

type Search = { q?: string; kategori?: string; urut?: string; hal?: string };

const PER_PAGE = 24;

export async function generateMetadata({ searchParams }: { searchParams: Promise<Search> }): Promise<Metadata> {
  const settings = await getSiteSettings();
  const { q = "", kategori = "", urut = "populer", hal = "1" } = await searchParams;
  const index = !q && !kategori && urut === "populer" && hal === "1";
  return pageMetadata({
    settings,
    title: q ? `Hasil pencarian "${q}"` : "Katalog akun premium murah",
    description: q
      ? `Produk digital yang cocok dengan pencarian "${q}" di SPNB STORE. Harga transparan, garansi tertulis, pengiriman kredensial otomatis.`
      : `Katalog akun dan lisensi digital premium: Netflix, Spotify, Canva, alat AI, dan lainnya. Harga mulai puluhan ribu, garansi tertulis, bayar QRIS, dikirim otomatis ke ${settings.city} dan seluruh Indonesia.`,
    path: "/katalog",
    keywords: ["katalog akun premium", "harga akun premium", "beli akun netflix murah", "lisensi digital murah"],
    index,
  });
}

export default async function KatalogPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { q = "", kategori = "", urut = "populer", hal = "1" } = await searchParams;
  const page = Math.max(1, Number(hal) || 1);
  const sort = urut === "murah" || urut === "mahal" ? urut : "populer";

  const [{ products, total }, categories, settings] = await Promise.all([
    getPublishedProducts({ q, category: kategori, sort, page, perPage: PER_PAGE }),
    getPublishedCategories(),
    getSiteSettings(),
  ]);

  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const qs = (patch: Record<string, string>) => {
    const params = new URLSearchParams({
      ...(q ? { q } : {}),
      ...(kategori ? { kategori } : {}),
      ...(urut !== "populer" ? { urut } : {}),
      ...(page > 1 ? { hal: String(page) } : {}),
      ...patch,
    });
    [...params.entries()].forEach(([k, v]) => {
      if (!v) params.delete(k);
    });
    const s = params.toString();
    return `/katalog${s ? `?${s}` : ""}`;
  };

  return (
    <>
    <MobileSearch />
    <div className="mx-auto max-w-[1280px] px-5 py-8 md:px-10 md:py-12">
      <JsonLd
        data={breadcrumbSchema([
          { name: "Beranda", path: "/" },
          { name: "Katalog", path: "/katalog" },
        ])}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Katalog akun premium murah",
          url: absoluteUrl("/katalog"),
          inLanguage: "id-ID",
          isPartOf: { "@id": `${absoluteUrl("/")}#website` },
        }}
      />
      <h1 className="text-[34px] font-bold tracking-tight md:text-[40px]">Katalog akun premium murah</h1>
      <p className="mt-2 max-w-[640px] text-[13.5px] leading-relaxed text-soft">
        Akun dan lisensi digital dari layanan ternama, dengan harga transparan dan garansi tertulis. Stok
        diperbarui otomatis dan pengiriman berjalan begitu pembayaran terverifikasi, tanpa biaya kirim ke seluruh
        Indonesia termasuk {settings.city}.
      </p>
      <p className="mt-1 text-[12.5px] text-muted">{total} produk tersedia saat ini</p>

      <div className="mt-6">
        <CategoryChips categories={categories} active={kategori} showCount />
      </div>

      {products.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-line px-6 py-12 text-center">
          <p className="text-[15px] font-semibold">Tidak ada produk yang cocok.</p>
          <p className="mt-1.5 text-[13px] text-muted">Coba kata kunci lain atau reset filter.</p>
          <Link href="/katalog" className="btn-ghost mt-5 h-10 px-5 text-sm">Reset pencarian</Link>
        </div>
      ) : (
        <>
          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="text-[12.5px] text-faint">
              {total} hasil{q ? ` untuk “${q}”` : ""}
              {pages > 1 ? ` · halaman ${page}/${pages}` : ""}
            </p>
            <nav aria-label="Urutkan produk" className="flex shrink-0 items-center gap-0.5 rounded-full border border-line bg-surface p-1 text-[12px] font-semibold text-muted">
              <Link href={qs({ urut: "populer", hal: "" })} className={`inline-flex min-h-[30px] items-center rounded-full px-3 ${sort === "populer" ? "bg-surface-2 text-fg" : "hover:text-fg"}`}>Populer</Link>
              <Link href={qs({ urut: "murah", hal: "" })} className={`inline-flex min-h-[30px] items-center rounded-full px-3 ${sort === "murah" ? "bg-surface-2 text-fg" : "hover:text-fg"}`}>Termurah</Link>
              <Link href={qs({ urut: "mahal", hal: "" })} className={`inline-flex min-h-[30px] items-center rounded-full px-3 ${sort === "mahal" ? "bg-surface-2 text-fg" : "hover:text-fg"}`}>Termahal</Link>
            </nav>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
            {products.map((p) => (
              <ProductCard key={p.slug} p={p} />
            ))}
          </div>
          {pages > 1 ? (
            <nav aria-label="Halaman katalog" className="mt-8 flex items-center justify-center gap-2">
              {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                <Link
                  key={n}
                  href={qs({ hal: n === 1 ? "" : String(n) })}
                  aria-current={n === page ? "page" : undefined}
                  className={`grid h-9 min-w-9 place-items-center rounded-full px-3 text-[12.5px] font-semibold ${n === page ? "bg-btn text-btn-fg" : "border border-line text-soft hover:text-fg"}`}
                >
                  {n}
                </Link>
              ))}
            </nav>
          ) : null}
        </>
      )}
    </div>
    </>
  );
}
