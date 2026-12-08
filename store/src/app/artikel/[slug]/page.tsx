import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getArticleBySlug, getLatestArticles } from "@/lib/articles";
import { ArticleBody, plainText } from "@/lib/article-format";
import { ArticleCard, ArticleCover, formatArticleDate } from "@/components/ArticleCard";
import { JsonLd } from "@/components/JsonLd";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { getSiteSettings } from "@/lib/settings";
import { articleSchema, breadcrumbSchema, pageMetadata } from "@/lib/seo";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const [article, settings] = await Promise.all([getArticleBySlug(slug), getSiteSettings()]);
  if (!article) return { title: "Artikel tidak ditemukan", robots: { index: false, follow: true } };
  return pageMetadata({
    settings,
    title: article.title,
    description: article.excerpt || plainText(article.content, 160),
    path: `/artikel/${article.slug}`,
    keywords: article.tag ? [article.tag.toLowerCase(), "artikel spnb store"] : ["artikel spnb store"],
    image: article.coverUrl,
    type: "article",
  });
}

export default async function ArtikelDetail({ params }: Params) {
  const { slug } = await params;
  const article = await getArticleBySlug(slug);
  if (!article) notFound();
  const others = await getLatestArticles(3, article.id);

  const settings = await getSiteSettings();
  const post = articleSchema({
    slug: article.slug,
    title: article.title,
    excerpt: article.excerpt,
    coverUrl: article.coverUrl,
    publishedAt: article.publishedAt,
    updatedAt: article.updatedAt,
    tag: article.tag,
    authorName: article.authorName,
    settings,
  });
  const crumbs = breadcrumbSchema([
    { name: "Beranda", path: "/" },
    { name: "Artikel", path: "/artikel" },
    ...(article.tag ? [{ name: article.tag, path: `/artikel?tag=${encodeURIComponent(article.tag)}` }] : []),
    { name: article.title, path: `/artikel/${article.slug}` },
  ]);

  return (
    <div className="mx-auto max-w-[1120px] px-5 py-8 md:px-10 md:py-12">
      <JsonLd data={post} />
      <JsonLd data={crumbs} />
      <Breadcrumbs
        items={[
          { name: "Beranda", href: "/" },
          { name: "Artikel", href: "/artikel" },
          ...(article.tag ? [{ name: article.tag, href: `/artikel?tag=${encodeURIComponent(article.tag)}` }] : []),
          { name: article.title },
        ]}
      />

      <div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <article className="min-w-0">
          <header>
            {article.tag ? (
              <span className="rounded-full border border-line px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted">
                {article.tag}
              </span>
            ) : null}
            <h1 className="mt-3 text-[28px] font-bold leading-[1.15] tracking-tight md:text-[38px]">{article.title}</h1>
            <p className="mt-3 text-[14px] leading-relaxed text-soft">{article.excerpt}</p>
            <p className="mt-3 text-[12px] text-faint">
              {formatArticleDate(article.publishedAt)} · {article.readingMinutes} menit baca
              {article.authorName ? ` · ${article.authorName}` : ""}
            </p>
          </header>

          {article.coverUrl ? (
            <div className="relative mt-6 aspect-[16/9] overflow-hidden rounded-3xl">
              <ArticleCover url={article.coverUrl} slug={article.slug} />
            </div>
          ) : null}

          <div className={`glass rounded-3xl p-5 md:p-8 ${article.coverUrl ? "mt-6" : "mt-7"}`}>
            <ArticleBody content={article.content} />
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href="/artikel" className="btn-ghost inline-flex h-10 items-center px-4 text-[13px]">
              ← Semua artikel
            </Link>
            <Link href="/katalog" className="btn-primary inline-flex h-10 items-center px-5 text-[13px]">
              Lihat katalog
            </Link>
          </div>
        </article>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="glass rounded-3xl p-5">
            <p className="eyebrow">Butuh akun premium?</p>
            <p className="mt-2 text-[13px] leading-relaxed text-soft">
              Pilih varian, bayar dengan QRIS, dan kredensial langsung tersedia di halaman pesanan.
            </p>
            <Link href="/katalog" className="btn-primary mt-4 inline-flex h-10 items-center px-5 text-[13px]">
              Buka katalog
            </Link>
            <Link href="/faq" className="mt-3 inline-flex min-h-[34px] items-center text-[12.5px] font-semibold text-haze hover:text-fg">
              Baca pertanyaan umum →
            </Link>
          </div>
        </aside>
      </div>

      {others.length > 0 ? (
        <section className="mt-12">
          <h2 className="text-[20px] font-bold tracking-tight">Artikel lain</h2>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((a) => (
              <ArticleCard key={a.id} article={a} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
