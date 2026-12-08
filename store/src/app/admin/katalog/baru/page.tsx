import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { createProduct } from "../../actions";

export default async function AdminProdukBaru({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireAdmin();
  const { error } = await searchParams;
  const categories = await prisma.category.findMany({ orderBy: { sort: "asc" } });

  return (
    <div className="max-w-[720px]">
      <Link href="/admin/katalog" className="text-[13px] font-semibold text-haze hover:text-white">← Katalog</Link>
      <h1 className="mt-3 text-[28px] font-bold tracking-tight">Produk baru</h1>
      <p className="mt-1.5 text-sm text-muted">
        Untuk produk milik sendiri (tanpa API supplier), pilih tipe pengiriman Manual, lalu tambahkan varian dan atur harganya di halaman berikutnya.
      </p>

      {error ? (
        <p className="mt-4 rounded-xl border border-danger/30 bg-tone-danger-bg px-3.5 py-2.5 text-[12.5px] text-danger">
          Slug sudah dipakai. Ganti slug lalu simpan lagi.
        </p>
      ) : null}

      <form action={createProduct} className="glass mt-6 space-y-3.5 rounded-3xl p-5">
        <label className="block">
          <span className="mb-1 block text-[12px] font-semibold text-soft">Judul</span>
          <input suppressHydrationWarning name="title" required placeholder="Canva Pro Sendiri" className="field" />
        </label>
        <label className="block">
          <span className="mb-1 block text-[12px] font-semibold text-soft">Slug (alamat produk)</span>
          <input suppressHydrationWarning name="slug" required placeholder="canva-pro-sendiri" className="field font-mono text-[13.5px]" />
        </label>
        <label className="block">
          <span className="mb-1 block text-[12px] font-semibold text-soft">Kategori</span>
          <select suppressHydrationWarning name="categoryId" required className="field">
            {categories.map((c) => (
              <option key={c.id} value={c.id} className="bg-surface-solid">{c.name}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-[12px] font-semibold text-soft">Tipe pengiriman</span>
          <select suppressHydrationWarning name="deliveryType" className="field">
            <option value="MANUAL" className="bg-surface-solid">Manual (saya kirim sendiri dari admin)</option>
            <option value="AUTO" className="bg-surface-solid">Otomatis (via API supplier)</option>
          </select>
        </label>
        <button suppressHydrationWarning type="submit" className="btn-primary h-11 px-5 text-sm">Buat produk</button>
      </form>
    </div>
  );
}
