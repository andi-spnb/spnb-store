import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { createArticle } from "../../actions";
import { ArticleForm, EMPTY_ARTICLE } from "../ArticleForm";

export const metadata = { title: "Artikel baru" };

export default async function AdminArtikelBaru({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireAdmin();
  const { error } = await searchParams;

  return (
    <div>
      <Link href="/admin/artikel" className="text-[12.5px] text-muted hover:text-fg">
        ← Artikel
      </Link>
      <h1 className="mt-1 text-[30px] font-bold tracking-tight">Artikel baru</h1>
      <p className="mt-1.5 max-w-[640px] text-sm text-muted">
        Artikel dibuat sebagai draf. Isi judul, ringkasan, dan isi, lalu tayangkan dari halaman daftar.
      </p>
      <div className="mt-6">
        <ArticleForm action={createArticle} initial={EMPTY_ARTICLE} submitLabel="Simpan draf" error={error} />
      </div>
    </div>
  );
}
