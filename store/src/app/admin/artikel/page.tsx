import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { deleteArticle, setArticleStatus } from "../actions";
import { ConfirmSubmit } from "../banner/ConfirmSubmit";

export const metadata = { title: "Artikel" };

function tanggal(date: Date | null) {
  return date ? date.toLocaleDateString("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" }) : "-";
}

export default async function AdminArtikel({
  searchParams,
}: {
  searchParams: Promise<{ hapus?: string }>;
}) {
  await requireAdmin();
  const { hapus } = await searchParams;

  const articles = await prisma.article.findMany({
    orderBy: [{ status: "asc" }, { publishedAt: "desc" }, { createdAt: "desc" }],
  });
  const published = articles.filter((a) => a.status === "PUBLISHED").length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[30px] font-bold tracking-tight">Artikel</h1>
          <p className="mt-1.5 text-sm text-muted">
            {articles.length} artikel, {published} tayang di /artikel.
          </p>
        </div>
        <Link href="/admin/artikel/baru" className="btn-primary h-10 px-4 text-[13px]">
          Artikel baru
        </Link>
      </div>

      {hapus ? (
        <p className="mt-4 rounded-xl border border-line bg-tone-ok-bg px-3.5 py-2.5 text-[12.5px] text-ok">
          Artikel dihapus.
        </p>
      ) : null}

      {articles.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-dashed border-line px-6 py-12 text-center">
          <p className="text-[14.5px] font-semibold">Belum ada artikel.</p>
          <p className="mt-1.5 text-[13px] text-muted">Tulis panduan pertama untuk pelanggan Anda.</p>
          <Link href="/admin/artikel/baru" className="btn-primary mt-5 inline-flex h-10 items-center px-5 text-[13px]">
            Tulis artikel
          </Link>
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          {articles.map((a) => (
            <div key={a.id} className="glass flex flex-wrap items-center gap-4 rounded-2xl p-4">
              <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-line">
                {a.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.coverUrl} alt="" aria-hidden="true" className="h-full w-full object-cover" />
                ) : (
                  <div
                    aria-hidden="true"
                    className="h-full w-full"
                    style={{
                      background:
                        "radial-gradient(110% 80% at 82% 12%, rgba(147,211,247,0.45) 0%, rgba(147,211,247,0) 58%), linear-gradient(135deg, #062b3d 0%, #0a4f68 55%, #0b6f92 100%)",
                    }}
                  />
                )}
              </div>

              <div className="min-w-0 flex-1 basis-[180px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      a.status === "PUBLISHED"
                        ? "bg-tone-ok-bg text-ok"
                        : a.status === "ARCHIVED"
                          ? "bg-tone-warn-bg text-warn"
                          : "bg-surface-2 text-muted"
                    }`}
                  >
                    {a.status === "PUBLISHED" ? "Tayang" : a.status === "ARCHIVED" ? "Arsip" : "Draf"}
                  </span>
                  {a.tag ? <span className="rounded-full border border-line px-2 py-0.5 text-[11px] text-muted">{a.tag}</span> : null}
                  <span className="text-[11.5px] text-faint">{tanggal(a.publishedAt)}</span>
                </div>
                <p className="mt-1.5 truncate text-[14.5px] font-bold">{a.title}</p>
                <p className="mt-0.5 truncate font-mono text-[11.5px] text-faint">/artikel/{a.slug}</p>
              </div>

              <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:shrink-0">
                {a.status === "PUBLISHED" ? (
                  <Link href={`/artikel/${a.slug}`} className="btn-ghost h-9 px-3.5 text-[12.5px]">
                    Lihat
                  </Link>
                ) : null}
                <Link href={`/admin/artikel/${a.id}`} className="btn-ghost h-9 px-3.5 text-[12.5px]">
                  Edit
                </Link>
                <form action={setArticleStatus}>
                  <input suppressHydrationWarning type="hidden" name="articleId" value={a.id} />
                  <input suppressHydrationWarning type="hidden" name="status" value={a.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED"} />
                  <button suppressHydrationWarning type="submit" className="btn-ghost h-9 px-3.5 text-[12.5px]">
                    {a.status === "PUBLISHED" ? "Turunkan" : "Tayangkan"}
                  </button>
                </form>
                <form action={deleteArticle}>
                  <input suppressHydrationWarning type="hidden" name="articleId" value={a.id} />
                  <ConfirmSubmit
                    message="Hapus artikel ini? Tindakan tidak bisa dibatalkan."
                    className="btn-ghost h-9 px-3.5 text-[12.5px] text-danger"
                  >
                    Hapus
                  </ConfirmSubmit>
                </form>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
