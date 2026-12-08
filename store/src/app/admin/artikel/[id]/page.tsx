import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { deleteArticle, setArticleStatus, updateArticle } from "../../actions";
import { ArticleForm } from "../ArticleForm";
import { ConfirmSubmit } from "../../banner/ConfirmSubmit";

export const metadata = { title: "Edit artikel" };

/** Date -> nilai input datetime-local dalam WIB (tanpa DST). */
function toLocalInput(date: Date | null): string {
  if (!date) return "";
  return new Date(date.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 16);
}

export default async function AdminArtikelEdit({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const { error, ok } = await searchParams;

  const article = await prisma.article.findUnique({ where: { id } });
  if (!article) notFound();

  const statusLabel = article.status === "PUBLISHED" ? "Tayang" : article.status === "ARCHIVED" ? "Arsip" : "Draf";

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href="/admin/artikel" className="text-[12.5px] text-muted hover:text-fg">
            ← Artikel
          </Link>
          <h1 className="mt-1 text-[30px] font-bold tracking-tight">Edit artikel</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted">
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                article.status === "PUBLISHED"
                  ? "bg-tone-ok-bg text-ok"
                  : article.status === "ARCHIVED"
                    ? "bg-tone-warn-bg text-warn"
                    : "bg-surface-2 text-muted"
              }`}
            >
              {statusLabel}
            </span>
            <Link href={`/artikel/${article.slug}`} className="font-mono text-[12px] text-haze hover:text-fg">
              /artikel/{article.slug}
            </Link>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {article.status === "PUBLISHED" ? (
            <Link href={`/artikel/${article.slug}`} className="btn-ghost h-10 px-4 text-[13px]">
              Lihat
            </Link>
          ) : null}
          <form action={setArticleStatus}>
            <input suppressHydrationWarning type="hidden" name="articleId" value={article.id} />
            <input suppressHydrationWarning type="hidden" name="status" value={article.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED"} />
            <button suppressHydrationWarning type="submit" className="btn-ghost h-10 px-4 text-[13px]">
              {article.status === "PUBLISHED" ? "Turunkan jadi draf" : "Tayangkan"}
            </button>
          </form>
          <form action={deleteArticle}>
            <input suppressHydrationWarning type="hidden" name="articleId" value={article.id} />
            <ConfirmSubmit
              message="Hapus artikel ini? Tindakan tidak bisa dibatalkan."
              className="btn-ghost h-10 px-4 text-[13px] text-danger"
            >
              Hapus
            </ConfirmSubmit>
          </form>
        </div>
      </div>

      {article.status === "PUBLISHED" ? (
        <p className="mt-3 text-[12px] text-faint">
          Terakhir diperbarui {article.updatedAt.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}.
          Perubahan pada artikel tayang langsung tampil di toko.
        </p>
      ) : null}

      <div className="mt-6">
        <ArticleForm
          action={updateArticle}
          articleId={article.id}
          submitLabel="Simpan perubahan"
          error={error}
          saved={ok === "1"}
          initial={{
            title: article.title,
            slug: article.slug,
            tag: article.tag,
            excerpt: article.excerpt,
            content: article.content,
            coverUrl: article.coverUrl ?? "",
            publishedAt: toLocalInput(article.publishedAt),
          }}
        />
      </div>
    </div>
  );
}
