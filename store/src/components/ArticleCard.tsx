import Link from "next/link";
import type { StoreArticle } from "@/lib/articles";

export function formatArticleDate(date: Date): string {
  return date.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  });
}

/** Tiga gradasi brand untuk sampul artikel yang punya gambar tidak penuh. */
const GRADIENTS = [
  "radial-gradient(110% 80% at 82% 12%, rgba(147,211,247,0.40) 0%, rgba(147,211,247,0) 58%), linear-gradient(135deg, #062b3d 0%, #0a4f68 55%, #0b6f92 100%)",
  "radial-gradient(100% 90% at 18% 8%, rgba(186,230,253,0.34) 0%, rgba(186,230,253,0) 62%), linear-gradient(200deg, #071f2c 0%, #0d3f56 60%, #10597a 100%)",
  "radial-gradient(120% 70% at 50% 0%, rgba(147,211,247,0.30) 0%, rgba(147,211,247,0) 55%), linear-gradient(120deg, #05222f 0%, #0b4a63 50%, #0a6285 100%)",
];

function gradientFor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return GRADIENTS[hash % GRADIENTS.length];
}

/** Sampul: foto bila ada, jika tidak gradasi brand yang stabil per artikel. */
export function ArticleCover({ url, slug }: { url: string | null; slug: string }) {
  if (url) {
    return (
      <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="" aria-hidden="true" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#04121b]/70 via-transparent to-transparent" />
      </>
    );
  }
  return <div aria-hidden="true" className="h-full w-full" style={{ background: gradientFor(slug) }} />;
}

function Meta({ article }: { article: StoreArticle }) {
  return (
    <p className="text-[11.5px] text-faint">
      {formatArticleDate(article.publishedAt)} · {article.readingMinutes} menit baca
      {article.authorName ? ` · ${article.authorName}` : ""}
    </p>
  );
}

/**
 * Kartu artikel. Artikel bersampul tampil sebagai kartu gambar; artikel tanpa
 * sampul tampil sebagai kartu teks agar tidak ada blok warna kosong.
 */
export function ArticleCard({ article, featured = false }: { article: StoreArticle; featured?: boolean }) {
  const withCover = Boolean(article.coverUrl);

  if (!withCover) {
    return (
      <article className="glass group flex flex-col rounded-3xl p-5">
        <Link href={`/artikel/${article.slug}`} className="flex h-full flex-col">
          {article.tag ? (
            <span className="w-fit rounded-full border border-line px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted">
              {article.tag}
            </span>
          ) : null}
          <h3
            className={`mt-3 font-bold leading-snug tracking-tight transition group-hover:text-haze ${
              featured ? "text-[21px] md:text-[27px]" : "text-[16.5px]"
            }`}
          >
            {article.title}
          </h3>
          <p
            className={`mt-2 leading-relaxed text-muted ${
              featured ? "text-[14px] md:line-clamp-2" : "text-[12.5px] line-clamp-3"
            }`}
          >
            {article.excerpt}
          </p>
          <div className="mt-auto pt-4">
            <Meta article={article} />
          </div>
        </Link>
      </article>
    );
  }

  return (
    <article className="glass group overflow-hidden rounded-3xl">
      <Link
        href={`/artikel/${article.slug}`}
        className={featured ? "block md:grid md:grid-cols-[1.1fr_1fr] md:items-stretch" : "block"}
      >
        <div
          className={`relative overflow-hidden ${
            featured ? "aspect-[16/9] md:aspect-auto md:h-full md:min-h-[300px]" : "aspect-[16/10]"
          }`}
        >
          <ArticleCover url={article.coverUrl} slug={article.slug} />
          {article.tag ? (
            <span className="absolute left-3 top-3 rounded-full border border-white/25 bg-black/35 px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.12em] text-white backdrop-blur-sm">
              {article.tag}
            </span>
          ) : null}
        </div>
        <div className={`p-4 ${featured ? "md:flex md:flex-col md:justify-center md:p-7" : ""}`}>
          <h3
            className={`font-bold leading-snug tracking-tight transition group-hover:text-haze ${
              featured ? "text-[19px] md:text-[26px]" : "text-[15.5px]"
            }`}
          >
            {article.title}
          </h3>
          <p className={`mt-1.5 leading-relaxed text-muted ${featured ? "text-[13.5px] md:line-clamp-3" : "text-[12.5px] line-clamp-2"}`}>
            {article.excerpt}
          </p>
          <div className="mt-3">
            <Meta article={article} />
          </div>
        </div>
      </Link>
    </article>
  );
}
