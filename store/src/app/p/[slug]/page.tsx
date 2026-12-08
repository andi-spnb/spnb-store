import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getProductBySlug, getPublishedProducts } from "@/lib/catalog";
import { ProductCard } from "@/components/ProductCard";
import VariantPicker from "@/components/VariantPicker";
import { IconInfo, IconShield } from "@/components/icons";
import { JsonLd } from "@/components/JsonLd";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { ArticleBody } from "@/lib/article-format";
import { rupiah } from "@/lib/format";
import { getSiteSettings } from "@/lib/settings";
import { breadcrumbSchema, pageMetadata, productSchema } from "@/lib/seo";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const [product, settings] = await Promise.all([getProductBySlug(slug), getSiteSettings()]);
  if (!product) return { title: "Produk tidak ditemukan", robots: { index: false, follow: true } };

  const harga = product.minPrice ? `mulai ${rupiah(product.minPrice)}` : "harga transparan";
  return pageMetadata({
    settings,
    title: `${product.title} ${harga}`,
    description: `${product.summary} Harga ${harga}, garansi tertulis, bayar QRIS, kredensial tampil otomatis setelah pembayaran terverifikasi.`,
    path: `/p/${product.slug}`,
    keywords: [
      `${product.title.toLowerCase()} murah`,
      `${product.title.toLowerCase()} makassar`,
      `beli ${product.title.toLowerCase()}`,
      `${product.category.toLowerCase()} premium`,
    ],
    type: "product",
  });
}

export default async function ProductPage({ params }: Params) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  // Produk sejenis: kategori sama, maks 4, tanpa produk ini.
  const { products } = await getPublishedProducts({ category: product.category, perPage: 8 });
  const related = products.filter((p) => p.slug !== product.slug).slice(0, 4);

  const settings = await getSiteSettings();
  // Tiga langkah pertama dari panduan produk (SNK), untuk kartu ringkas.
  const langkahSingkat = product.usageGuide
    .split("\n")
    .map((line) => line.replace(/^\d+[.)]\s*/, "").trim())
    .filter(Boolean)
    .slice(0, 3);
  const prices = product.variants.map((v) => v.price).filter((v) => v > 0);
  const jsonLd = productSchema({
    settings,
    slug: product.slug,
    title: product.title,
    summary: product.summary,
    category: product.category,
    brand: product.title.split(" ")[0],
    price: prices.length ? Math.min(...prices) : 0,
    maxPrice: prices.length > 1 ? Math.max(...prices) : undefined,
    inStock: product.stock > 0,
    warrantyDays: product.warrantyDays,
  });
  const crumbs = breadcrumbSchema([
    { name: "Beranda", path: "/" },
    { name: "Katalog", path: "/katalog" },
    { name: product.title, path: `/p/${product.slug}` },
  ]);

  return (
    <div className="mx-auto max-w-[1280px] px-5 py-6 md:px-10 md:py-8">
      <JsonLd data={jsonLd} />
      <JsonLd data={crumbs} />
      <Breadcrumbs
        items={[
          { name: "Beranda", href: "/" },
          { name: "Katalog", href: "/katalog" },
          { name: product.category, href: `/katalog?kategori=${encodeURIComponent(product.category)}` },
          { name: product.title },
        ]}
      />

      <div className="mt-5 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,600px)_minmax(0,1fr)]">
        <div className="grid h-72 place-items-center overflow-hidden rounded-3xl lg:h-[440px]"
          style={product.imageUrl ? undefined : { background: "radial-gradient(90% 70% at 28% 18%, #ffffff40 0%, transparent 70%), linear-gradient(135deg, #00b6dd, #0071bc)" }}>
          {product.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.imageUrl} alt={product.title} className="h-72 w-full object-cover lg:h-[440px]" />
          ) : (
            <span className="text-[120px] font-bold leading-none text-ink lg:text-[160px]">{product.title.charAt(0)}</span>
          )}
        </div>

        <div className="space-y-6">
          <div>
            <p className="eyebrow">{product.category}</p>
            <h1 className="mt-2 text-[34px] font-bold tracking-tight md:text-[40px]">{product.title}</h1>
            <p className="mt-3 text-[14.5px] leading-relaxed text-soft">{product.summary}</p>
          </div>

          <VariantPicker product={product} />

          {product.warrantyDays || product.deliveryType ? (
            <div className="space-y-2.5">
              {product.warrantyDays ? (
                <div className="flex gap-3.5 rounded-2xl border border-line bg-surface-2 p-4">
                  <IconShield className="mt-0.5 h-[18px] w-[18px] shrink-0 text-haze" />
                  <div>
                    <p className="text-[13.5px] font-bold">Garansi {product.warrantyDays} hari</p>
                    <p className="mt-0.5 text-[12.5px] leading-relaxed text-muted">
                      Garansi {product.warrantyDays} hari: akun tidak bisa diakses sejak awal atau berubah sandi saat garansi aktif.
                    </p>
                  </div>
                </div>
              ) : null}
              <div className="flex gap-3.5 rounded-2xl border border-line bg-surface-2 p-4">
                <IconInfo className="mt-0.5 h-[18px] w-[18px] shrink-0 text-haze" />
                <div>
                  <p className="text-[13.5px] font-bold">Panduan penggunaan</p>
                  {langkahSingkat.length ? (
                    <ol className="mt-1 space-y-0.5 text-[12.5px] leading-relaxed text-muted">
                      {langkahSingkat.map((step, i) => (
                        <li key={step} className="flex gap-1.5">
                          <span className="tabular-nums text-haze">{i + 1}.</span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <ul className="mt-1 list-inside list-disc space-y-0.5 text-[12.5px] leading-relaxed text-muted">
                      <li>Gunakan email dan kata sandi yang tertera untuk masuk.</li>
                      <li>Jangan mengubah email, kata sandi, atau data profil akun.</li>
                      <li>Hubungi admin lewat WhatsApp bila menemui kendala saat garansi aktif.</li>
                    </ul>
                  )}
                  {product.usageGuide ? (
                    <a href="#panduan" className="mt-2 inline-flex min-h-[30px] items-center text-[12.5px] font-semibold text-haze hover:text-fg">
                      Panduan lengkap dan ketentuan →
                    </a>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {product.description || product.usageGuide || product.warrantyText ? (
        <section className="mt-12 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="glass rounded-3xl p-5 md:p-7">
            {product.description ? <ArticleBody content={product.description} /> : null}

            {product.usageGuide ? (
              <div id="panduan" className="scroll-mt-24">
                <h2 className="mt-8 text-[21px] font-bold leading-snug tracking-tight md:text-[23px]">Cara aktivasi</h2>
                <div className="mt-4">
                  <ArticleBody content={product.usageGuide} />
                </div>
              </div>
            ) : null}
          </div>

          <div className="space-y-4">
            {product.warrantyText ? (
              <div className="glass rounded-3xl p-5">
                <span className="grid h-9 w-9 place-items-center rounded-2xl border border-line-strong bg-surface-2">
                  <IconShield className="h-4 w-4 text-haze" />
                </span>
                <h2 className="mt-3 text-[15px] font-bold">Garansi dan klaim</h2>
                <div className="mt-3">
                  <ArticleBody content={product.warrantyText} />
                </div>
                <div className="mt-4 flex flex-col gap-1 border-t border-line pt-3 text-[12.5px]">
                  <Link href="/garansi" className="inline-flex min-h-[32px] items-center font-semibold text-haze hover:text-fg">
                    Kebijakan garansi toko →
                  </Link>
                  <a
                    href="https://snk.spnbdigital.id"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[32px] items-center font-semibold text-haze hover:text-fg"
                  >
                    Syarat &amp; ketentuan per produk →
                  </a>
                </div>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {related.length > 0 ? (
        <section className="mt-12">
          <h2 className="text-xl font-bold">Produk sejenis</h2>
          <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.slug} p={p} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
