import Link from "next/link";
import type { Metadata } from "next";
import { getPublishedArticles } from "@/lib/articles";
import { ArticleCard } from "@/components/ArticleCard";
import { MobileSearch } from "@/components/Header";
import { JsonLd } from "@/components/JsonLd";
import { getSiteSettings } from "@/lib/settings";
import { breadcrumbSchema, pageMetadata } from "@/lib/seo";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ tag?: string; hal?: string }> }): Promise<Metadata> {
  const settings = await getSiteSettings();
  const { tag = "", hal = "1" } = await searchParams;
  return pageMetadata({
    settings,
    title: tag ? `Artikel topik ${tag}` : "Artikel dan panduan",
    description: tag
      ? `Artikel SPNB STORE dengan topik ${tag}: panduan memilih varian, garansi, dan cara memakai akun premium dengan aman.`
      : "Panduan, tips, dan kabar dari SPNB STORE: cara memilih varian, memahami garansi, dan memakai produk digital dengan aman.",
    path: "/artikel",
    keywords: ["panduan akun premium", "tips beli akun digital", "artikel spnb store"],
    index: !tag && hal === "1",
  });
}

const PER_PAGE = 9;

export default async function ArtikelPage({
  searchParams,
}: {
  searchParams: Promise<{ tag?: string; hal?: string }>;
}) {
  const { tag = "", hal = "1" } = await searchParams;
  const page = Math.max(1, Number(hal) || 1);
  const { articles, total, tags } = await getPublishedArticles({ tag, page, perPage: PER_PAGE });
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const [featured, ...rest] = articles;
  const qs = (patch: Record<string, string>) => {
    const params = new URLSearchParams({ ...(tag ? { tag } : {}), ...(page > 1 ? { hal: String(page) } : {}), ...patch });
    [...params.entries()].forEach(([k, v]) => {
      if (!v) params.delete(k);
    });
    const s = params.toString();
    return `/artikel${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <JsonLd
        data={breadcrumbSchema([
          { name: "Beranda", path: "/" },
          { name: "Artikel", path: "/artikel" },
        ])}
      />
      <MobileSearch />
      <div className="mx-auto max-w-[1120px] px-5 py-8 md:px-10 md:py-12">
        <p className="eyebrow">Artikel</p>
        <h1 className="mt-2 text-[30px] font-bold tracking-tight md:text-[38px]">Panduan dan kabar toko</h1>
        <p className="mt-2 max-w-[620px] text-[13.5px] leading-relaxed text-soft">
          Cara memilih produk yang tepat, memahami garansi, dan memakai akun digital dengan aman. Ditulis oleh tim
          SPNB STORE.
        </p>

        {tags.length > 0 ? (
          <nav aria-label="Filter topik" className="mt-5 flex flex-wrap gap-2">
            <Link
              href="/artikel"
              className={`rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold transition ${
                tag ? "border-line text-soft hover:text-fg" : "border-transparent bg-btn text-btn-fg"
              }`}
            >
              Semua
            </Link>
            {tags.map((t) => (
              <Link
                key={t.tag}
                href={qs({ tag: t.tag, hal: "" })}
                className={`rounded-full border px-3.5 py-1.5 text-[12.5px] font-semibold transition ${
                  tag === t.tag ? "border-transparent bg-btn text-btn-fg" : "border-line text-soft hover:text-fg"
                }`}
              >
                {t.tag} <span className="text-faint">{t.count}</span>
              </Link>
            ))}
          </nav>
        ) : null}

        {articles.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-dashed border-line px-6 py-14 text-center">
            <p className="text-[15px] font-semibold">{tag ? "Belum ada artikel untuk topik ini." : "Belum ada artikel."}</p>
            <p className="mt-1.5 text-[13px] text-muted">
              {tag ? "Coba topik lain atau lihat semua artikel." : "Artikel baru akan tampil di sini."}
            </p>
            {tag ? (
              <Link href="/artikel" className="btn-ghost mt-5 inline-flex h-10 items-center px-5 text-[13px]">
                Semua artikel
              </Link>
            ) : null}
          </div>
        ) : (
          <>
            <div className="mt-8">
              <ArticleCard article={featured} featured />
            </div>
            {rest.length > 0 ? (
              <div
                className={`mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 ${
                  rest.length >= 3 ? "lg:grid-cols-3" : ""
                }`}
              >
                {rest.map((a) => (
                  <ArticleCard key={a.id} article={a} />
                ))}
              </div>
            ) : null}

            {pages > 1 ? (
              <nav aria-label="Halaman artikel" className="mt-8 flex items-center justify-center gap-2">
                {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                  <Link
                    key={n}
                    href={qs({ hal: n === 1 ? "" : String(n) })}
                    aria-current={n === page ? "page" : undefined}
                    className={`grid h-9 min-w-9 place-items-center rounded-full px-3 text-[12.5px] font-semibold ${
                      n === page ? "bg-btn text-btn-fg" : "border border-line text-soft hover:text-fg"
                    }`}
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
