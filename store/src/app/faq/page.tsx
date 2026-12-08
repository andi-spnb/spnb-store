import Link from "next/link";
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { getActiveFaqs, getSiteSettings } from "@/lib/settings";
import { breadcrumbSchema, faqSchema, pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  return pageMetadata({
    settings,
    title: "Pertanyaan umum",
    description:
      "Jawaban singkat soal cara pesan, pembayaran QRIS, waktu pengiriman kredensial, garansi, dan keamanan data di SPNB STORE.",
    path: "/faq",
    keywords: ["faq spnb store", "cara pesan akun premium", "garansi akun premium"],
  });
}

export default async function FaqPage() {
  const [faqs, settings] = await Promise.all([getActiveFaqs(), getSiteSettings()]);
  const crumbs = breadcrumbSchema([
    { name: "Beranda", path: "/" },
    { name: "Pertanyaan umum", path: "/faq" },
  ]);

  return (
    <div className="mx-auto max-w-[820px] px-5 py-10 md:py-14">
      <JsonLd data={faqSchema(faqs)} />
      <JsonLd data={crumbs} />

      <Breadcrumbs items={[{ name: "Beranda", href: "/" }, { name: "Pertanyaan umum" }]} />

      <h1 className="mt-3 text-[32px] font-bold tracking-tight md:text-[38px]">Pertanyaan umum</h1>
      <p className="mt-2.5 max-w-[600px] text-[13.5px] leading-relaxed text-soft">
        Ringkasan hal yang paling sering ditanyakan pelanggan {settings.siteName}. Dukungan langsung lewat WhatsApp
        pada jam {settings.supportHours}.
      </p>

      {faqs.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-dashed border-line px-5 py-8 text-center text-[13.5px] text-muted">
          Belum ada pertanyaan yang tayang.
        </p>
      ) : (
        <div className="glass mt-8 divide-y divide-line rounded-3xl px-5 py-2 md:px-8">
          {faqs.map((f) => (
            <details key={f.id} className="group py-4">
              <summary className="flex min-h-[44px] cursor-pointer items-center justify-between gap-4 text-[14.5px] font-semibold marker:content-none">
                {f.question}
                <span aria-hidden="true" className="text-haze transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2.5 text-[13.5px] leading-relaxed text-soft">{f.answer}</p>
            </details>
          ))}
        </div>
      )}

      <div className="glass mt-6 rounded-2xl p-5">
        <p className="text-[14px] font-semibold">Masih ada pertanyaan?</p>
        <p className="mt-1 text-[13px] leading-relaxed text-soft">
          Chat kami di WhatsApp pada jam {settings.supportHours}, sertakan nomor pesanan bila pertanyaan terkait
          transaksi. Untuk pembeli di {settings.city}, proses dan waktu layanan sama karena semua produk dikirim
          secara digital.
        </p>
        <div className="mt-3 flex flex-wrap gap-2.5">
          <a
            href={`https://wa.me/${settings.whatsapp}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary inline-flex h-11 items-center px-5 text-[13px]"
          >
            Chat WhatsApp
          </a>
          <Link href="/garansi" className="btn-ghost inline-flex h-11 items-center px-5 text-[13px]">
            Baca garansi
          </Link>
          <Link href="/makassar" className="btn-ghost inline-flex h-11 items-center px-5 text-[13px]">
            Belanja dari {settings.city}
          </Link>
        </div>
      </div>
    </div>
  );
}
