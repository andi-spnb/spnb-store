import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import {
  addStockCredentialsAction,
  createManualVariant,
  deleteProductMedia,
  deleteStockCredentialAction,
  setProductStatus,
  setVariantStatus,
  syncVariantStockAction,
  updateProduct,
  updateVariant,
  uploadProductMedia,
} from "../../actions";
import { rupiah } from "@/lib/format";
import { maskCredential } from "@/lib/stock-credentials";
import { heldQtyMap, rawStock } from "@/modules/stock/holds";

const MEDIA_ERRORS: Record<string, string> = {
  media: "Gambar wajib dipilih.",
  "media-ukuran": "Ukuran gambar melebihi 3 MB.",
  "media-tipe": "Format harus JPG, PNG, atau WebP.",
};

const MEDIA_OK: Record<string, string> = {
  media: "Gambar produk tersimpan.",
  "media-hapus": "Gambar produk dihapus.",
};

export default async function AdminKatalogEditor({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const admin = await requireAdmin();
  const { id } = await params;
  const { error: mediaError, ok: mediaOkFlag } = await searchParams;
  const photoError = mediaError ? MEDIA_ERRORS[mediaError] : undefined;
  const photoOk = mediaOkFlag ? MEDIA_OK[mediaOkFlag] : undefined;

  const [product, categories] = await Promise.all([
    prisma.product.findUnique({
      where: { id },
      include: {
        variants: {
          include: { supplierVariation: true, stockCredentials: { orderBy: { position: "asc" } } },
          orderBy: { sellPrice: "asc" },
        },
        media: true,
      },
    }),
    prisma.category.findMany({ orderBy: { sort: "asc" } }),
  ]);
  if (!product) notFound();

  const media = [...product.media].sort((a, b) => a.sort - b.sort);

  // Stok yang sedang ditahan pesanan belum dibayar (D-79), untuk ditampilkan ke admin.
  const held = await heldQtyMap(product.variants.map((v) => v.id));

  // Jumlah akun terkirim per varian (D-88), untuk panel stok akun.
  const deliveredRows = await prisma.stockCredential.groupBy({
    by: ["variantId"],
    where: { variantId: { in: product.variants.map((v) => v.id) }, status: "DELIVERED" },
    _count: { _all: true },
  });
  const deliveredMap = new Map(deliveredRows.map((r) => [r.variantId, r._count._all]));
  const isManualProduct = product.variants.every((v) => !v.supplierVariation);

  const isOwner = admin.user.role === "OWNER";
  const canPublish =
    product.summary && product.description && product.usageGuide && product.warrantyText && product.variants.length > 0;

  return (
    <div>
      <Link href="/admin/katalog" className="text-[13px] font-semibold text-haze hover:text-fg">
        ← Katalog
      </Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-[28px] font-bold tracking-tight">{product.title}</h1>
        <span className="rounded-full border border-line px-2.5 py-1 text-[11.5px] font-semibold text-muted">
          {product.status}
        </span>
      </div>
      <p className="mt-1 text-[12.5px] text-faint">Slug: {product.slug} · {product.variants.length} varian</p>

      {product.status !== "PUBLISHED" ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <form action={setProductStatus}>
            <input suppressHydrationWarning type="hidden" name="productId" value={product.id} />
            <input suppressHydrationWarning type="hidden" name="status" value="PUBLISHED" />
            <button suppressHydrationWarning type="submit" disabled={!canPublish} className="btn-primary h-10 px-4 text-[13px] disabled:opacity-40">
              Publikasikan
            </button>
          </form>
          {product.status !== "BLOCKED" || isOwner ? (
            <form action={setProductStatus} className="flex items-center gap-2">
              <input suppressHydrationWarning type="hidden" name="productId" value={product.id} />
              <input suppressHydrationWarning type="hidden" name="status" value="BLOCKED" />
              <input suppressHydrationWarning name="reason" placeholder="Alasan blokir" className="field h-10 w-[200px] text-[12.5px]" />
              <button suppressHydrationWarning type="submit" className="btn-ghost h-10 px-4 text-[13px]">Blokir</button>
            </form>
          ) : null}
          {!canPublish ? (
            <span className="text-[11.5px] text-warn">Lengkapi ringkasan, deskripsi, panduan, dan garansi sebelum publikasi.</span>
          ) : null}
        </div>
      ) : null}

      <form action={updateProduct} className="glass mt-6 space-y-3.5 rounded-3xl p-5">
        <input suppressHydrationWarning type="hidden" name="productId" value={product.id} />
        <p className="text-sm font-bold">Konten produk</p>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-muted">Judul</span>
            <input suppressHydrationWarning name="title" defaultValue={product.title} className="field h-11 text-[13.5px]" required />
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-muted">Slug</span>
            <input suppressHydrationWarning name="slug" defaultValue={product.slug} className="field h-11 font-mono text-[13px]" required />
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-muted">Kategori</span>
            <select suppressHydrationWarning name="categoryId" defaultValue={product.categoryId} className="field h-11 text-[13.5px]">
              {categories.map((c) => (
                <option key={c.id} value={c.id} className="bg-surface-solid">{c.name}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-muted">Tipe pengiriman</span>
            <select suppressHydrationWarning name="deliveryType" defaultValue={product.deliveryType} className="field h-11 text-[13.5px]">
              <option value="AUTO" className="bg-surface-solid">Otomatis (API supplier)</option>
              {isManualProduct ? <option value="AUTO_STOCK" className="bg-surface-solid">Otomatis (stok akun)</option> : null}
              <option value="MANUAL" className="bg-surface-solid">Manual (admin)</option>
            </select>
            {product.deliveryType === "AUTO_STOCK" ? (
              <span className="mt-1 block text-[11px] text-muted">Akun yang diunggah dikirim otomatis begitu pesanan dibayar.</span>
            ) : null}
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-muted">Masa garansi (hari, kosong = tanpa)</span>
            <input suppressHydrationWarning name="warrantyDays" type="number" min={0} defaultValue={product.warrantyDays ?? ""} className="field h-11 text-[13.5px]" />
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-muted">Urutan</span>
            <input suppressHydrationWarning name="sort" type="number" defaultValue={product.sort} className="field h-11 text-[13.5px]" />
          </label>
        </div>
        <label className="block">
          <span className="mb-1 block text-[12px] font-semibold text-muted">Ringkasan (tampil di kartu)</span>
          <textarea suppressHydrationWarning name="summary" defaultValue={product.summary} rows={2} className="field h-auto py-2.5 text-[13.5px]" />
        </label>
        <label className="block">
          <span className="mb-1 block text-[12px] font-semibold text-muted">Deskripsi</span>
          <textarea suppressHydrationWarning name="description" defaultValue={product.description} rows={3} className="field h-auto py-2.5 text-[13.5px]" />
        </label>
        <label className="block">
          <span className="mb-1 block text-[12px] font-semibold text-muted">Panduan penggunaan</span>
          <textarea suppressHydrationWarning name="usageGuide" defaultValue={product.usageGuide} rows={3} className="field h-auto py-2.5 text-[13.5px]" />
        </label>
        <label className="block">
          <span className="mb-1 block text-[12px] font-semibold text-muted">Teks garansi</span>
          <textarea suppressHydrationWarning name="warrantyText" defaultValue={product.warrantyText} rows={2} className="field h-auto py-2.5 text-[13.5px]" />
        </label>
        <button suppressHydrationWarning type="submit" className="btn-primary h-11 px-5 text-sm">Simpan konten</button>
      </form>

      <div className="mt-6">
        <p className="text-sm font-bold">Varian</p>
        <p className="mt-1 text-[12.5px] text-muted">
          Harga jual wajib lolos aturan margin (D-19). Varian DRAFT hanya terlihat admin.
        </p>
        <div className="mt-3 space-y-2.5">
          {product.variants.map((v) => (
            <div key={v.id} className="glass rounded-2xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-mono text-[12px] text-faint">
                  {v.supplierVariation
                    ? `supplier: ${v.supplierVariation.nameRaw} · modal ${rupiah(v.supplierVariation.cost)}`
                    : `manual · modal ${rupiah(v.manualCost ?? 0)}`}
                  {` · stok ${rawStock(v)} · tersedia ${Math.max(0, rawStock(v) - (held.get(v.id) ?? 0))}`}
                  {(held.get(v.id) ?? 0) > 0 ? ` · ditahan ${held.get(v.id)}` : ""}
                </p>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${v.status === "PUBLISHED" ? "bg-tone-ok-bg text-ok" : v.status === "BLOCKED" ? "bg-tone-danger-bg text-danger" : "bg-surface-2 text-muted"}`}>
                  {v.status}{v.priceCheck === "BELOW_MARGIN" ? " · BELOW_MARGIN" : ""}
                </span>
              </div>
              <form action={updateVariant} className="mt-2.5 flex flex-wrap items-end gap-2.5">
                <input suppressHydrationWarning type="hidden" name="variantId" value={v.id} />
                <label className="block">
                  <span className="mb-1 block text-[11px] text-muted">Nama tampilan</span>
                  <input suppressHydrationWarning name="displayName" defaultValue={v.displayName} className="field h-10 w-[160px] text-[13px]" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] text-muted">Durasi</span>
                  <input suppressHydrationWarning name="durationLabel" defaultValue={v.durationLabel} className="field h-10 w-[120px] text-[13px]" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] text-muted">Harga jual</span>
                  <input suppressHydrationWarning name="sellPrice" type="number" defaultValue={v.sellPrice} className="field h-10 w-[120px] text-[13px]" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] text-muted">Maks/pesanan</span>
                  <input suppressHydrationWarning name="maxQtyPerOrder" type="number" defaultValue={v.maxQtyPerOrder} className="field h-10 w-[90px] text-[13px]" />
                </label>
                <button suppressHydrationWarning type="submit" className="btn-ghost h-10 px-3.5 text-[12.5px]">Simpan</button>
              </form>
              <div className="mt-2 flex gap-2">
                {(["PUBLISHED", "HIDDEN"] as const).map((s) => (
                  <form key={s} action={setVariantStatus}>
                    <input suppressHydrationWarning type="hidden" name="variantId" value={v.id} />
                    <input suppressHydrationWarning type="hidden" name="status" value={s} />
                    <button suppressHydrationWarning type="submit" className="text-[11.5px] font-semibold text-haze hover:text-fg">{s === "PUBLISHED" ? "Publikasikan" : "Sembunyikan"}</button>
                  </form>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {isManualProduct ? (
        <div className="mt-6">
          <p className="text-sm font-bold">Stok akun (kirim otomatis)</p>
          <p className="mt-1 text-[12.5px] text-muted">
            Isi akun sekali; saat pesanan dibayar sistem mengirimkannya sendiri (D-88). Saat tipe pengiriman
            "Otomatis (stok akun)", stok varian mengikuti jumlah akun tersedia.
          </p>
          <div className="mt-3 space-y-2.5">
            {product.variants.map((v) => {
              const available = v.stockCredentials.filter((c) => c.status === "AVAILABLE");
              const delivered = deliveredMap.get(v.id) ?? 0;
              const stockNow = rawStock(v);
              return (
                <div key={v.id} className="glass rounded-2xl p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[13px] font-semibold">{v.displayName}</p>
                    <p className="text-[11.5px] text-muted">
                      tersedia{" "}
                      <span className={`font-semibold ${available.length === 0 ? "text-warn" : "text-ok"}`}>{available.length}</span>
                      {" · terkirim "}
                      {delivered}
                    </p>
                  </div>
                  <details className="mt-2">
                    <summary className="cursor-pointer text-[12px] font-semibold text-haze">Kelola akun</summary>
                    <form action={addStockCredentialsAction} className="mt-2.5 space-y-2">
                      <input suppressHydrationWarning type="hidden" name="productId" value={product.id} />
                      <input suppressHydrationWarning type="hidden" name="variantId" value={v.id} />
                      <textarea
                        suppressHydrationWarning
                        name="credentials"
                        rows={4}
                        required
                        placeholder={"Satu akun per baris, contoh:\nemail@akun.com — sandi123"}
                        className="field h-auto py-2.5 font-mono text-[12.5px]"
                      />
                      <button suppressHydrationWarning type="submit" className="btn-primary h-9 px-4 text-[12.5px]">
                        Tambah ke stok
                      </button>
                    </form>
                    {available.length > 0 ? (
                      <ul className="mt-3 space-y-1">
                        {available.map((c) => (
                          <li key={c.id} className="flex items-center justify-between gap-2 border-t border-line pt-1.5 text-[12px]">
                            <span className="min-w-0 truncate font-mono text-muted">
                              #{c.position} · {maskCredential(c)}
                            </span>
                            <form action={deleteStockCredentialAction}>
                              <input suppressHydrationWarning type="hidden" name="credentialId" value={c.id} />
                              <input suppressHydrationWarning type="hidden" name="productId" value={product.id} />
                              <button suppressHydrationWarning type="submit" className="shrink-0 text-[11.5px] font-semibold text-danger hover:underline">
                                Hapus
                              </button>
                            </form>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-[12px] text-muted">Belum ada akun tersedia.</p>
                    )}
                    {stockNow !== available.length ? (
                      <form action={syncVariantStockAction} className="mt-2">
                        <input suppressHydrationWarning type="hidden" name="productId" value={product.id} />
                        <input suppressHydrationWarning type="hidden" name="variantId" value={v.id} />
                        <button suppressHydrationWarning type="submit" className="text-[11.5px] font-semibold text-haze hover:text-fg">
                          Sinkronkan stok varian ({stockNow} → {available.length})
                        </button>
                      </form>
                    ) : null}
                  </details>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <form action={createManualVariant} className="glass mt-4 space-y-3 rounded-3xl p-5">
        <input suppressHydrationWarning type="hidden" name="productId" value={product.id} />
        <p className="text-sm font-bold">Tambah varian manual (produk milik sendiri)</p>
        <div className="flex flex-wrap items-end gap-2.5">
          <label className="block">
            <span className="mb-1 block text-[11px] text-faint">Nama tampilan</span>
            <input suppressHydrationWarning name="displayName" required placeholder="1 Bulan · 1 Akun" className="field h-10 w-[180px] text-[13px]" />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] text-faint">Durasi</span>
            <input suppressHydrationWarning name="durationLabel" placeholder="1 Bulan" className="field h-10 w-[110px] text-[13px]" />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] text-faint">Harga jual</span>
            <input suppressHydrationWarning name="sellPrice" type="number" min={1} required className="field h-10 w-[110px] text-[13px]" />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] text-faint">Stok</span>
            <input suppressHydrationWarning name="manualStock" type="number" min={0} defaultValue={0} className="field h-10 w-[90px] text-[13px]" />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] text-faint">Modal (untuk margin)</span>
            <input suppressHydrationWarning name="manualCost" type="number" min={0} defaultValue={0} className="field h-10 w-[110px] text-[13px]" />
          </label>
          <button suppressHydrationWarning type="submit" className="btn-ghost h-10 px-3.5 text-[12.5px]">Tambah varian</button>
        </div>
        <p className="text-[11.5px] text-faint">Varian masuk DRAFT; publikasikan setelah harga dan stok benar.</p>
      </form>

      <div className="glass mt-6 rounded-3xl p-5">
        <p className="text-sm font-bold">Media produk</p>
        <p className="mt-1.5 max-w-[560px] text-[12.5px] leading-relaxed text-muted">
          Gambar pertama dipakai pada kartu katalog, halaman produk, dan pratinjau bagikan. Format JPG, PNG, atau WebP, maksimal 3 MB. Tanpa gambar, kartu memakai tile huruf.
        </p>

        {photoError ? (
          <p role="alert" className="mt-3 rounded-xl border border-danger/30 bg-tone-danger-bg px-3.5 py-2.5 text-[12.5px] text-danger">
            {photoError}
          </p>
        ) : null}
        {photoOk ? (
          <p role="status" className="mt-3 rounded-xl border border-line bg-tone-ok-bg px-3.5 py-2.5 text-[12.5px] text-ok">
            {photoOk}
          </p>
        ) : null}

        {media.length > 0 ? (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {media.map((m, index) => (
              <div key={m.id} className="overflow-hidden rounded-2xl border border-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/media/${m.filePath}`} alt={m.alt ?? `Gambar ${product.title}`} className="aspect-[4/3] w-full object-cover" />
                <div className="flex items-center justify-between gap-2 px-2.5 py-2">
                  <span className="text-[11px] text-faint">{index === 0 ? "Utama" : `#${index + 1}`} · {Math.round(m.size / 1024)} KB</span>
                  <form action={deleteProductMedia}>
                    <input suppressHydrationWarning type="hidden" name="mediaId" value={m.id} />
                    <button suppressHydrationWarning type="submit" className="text-[11px] font-semibold text-danger hover:underline">
                      Hapus
                    </button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 rounded-2xl border border-dashed border-line px-4 py-6 text-center text-[12.5px] text-muted">
            Belum ada gambar. Kartu produk memakai tile huruf.
          </p>
        )}

        <form action={uploadProductMedia} className="mt-4 flex flex-wrap items-end gap-2.5 border-t border-line pt-4">
          <input suppressHydrationWarning type="hidden" name="productId" value={product.id} />
          <label className="block">
            <span className="mb-1 block text-[11.5px] text-muted">Berkas gambar</span>
            <input
              suppressHydrationWarning
              type="file"
              name="file"
              accept="image/jpeg,image/png,image/webp"
              required
              className="block w-full max-w-[320px] cursor-pointer rounded-xl border border-line-strong bg-surface px-3 py-2.5 text-[12px] file:mr-3 file:rounded-full file:border-0 file:bg-surface-2 file:px-3 file:py-1.5 file:text-[11.5px] file:font-semibold file:text-fg"
            />
          </label>
          <label className="block min-w-[180px] flex-1">
            <span className="mb-1 block text-[11.5px] text-muted">Teks alternatif (opsional)</span>
            <input suppressHydrationWarning name="alt" maxLength={120} placeholder="mis. Logo Canva Pro" className="field h-10 text-[12.5px]" />
          </label>
          <button suppressHydrationWarning type="submit" className="btn-primary h-10 px-4 text-[12.5px]">
            Unggah
          </button>
        </form>
      </div>
    </div>
  );
}
