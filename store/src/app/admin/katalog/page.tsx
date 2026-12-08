import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { syncCatalogNow, setProductStatus } from "../actions";
import { rupiah } from "@/lib/format";

export default async function AdminKatalog() {
  await requireAdmin();

  const products = await prisma.product.findMany({
    orderBy: [{ status: "asc" }, { title: "asc" }],
    include: {
      category: true,
      variants: { include: { supplierVariation: true } },
    },
  });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[30px] font-bold tracking-tight">Katalog</h1>
          <p className="mt-1.5 text-sm text-muted">
            {products.length} produk dari sinkronisasi supplier. Status mengatur visibilitas ke pelanggan.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link href="/admin/katalog/baru" className="btn-primary h-10 px-4 text-[13px]">
            Produk baru
          </Link>
          <form action={syncCatalogNow}>
            <button suppressHydrationWarning type="submit" className="btn-ghost h-10 px-4 text-[13px]">
              Sinkron sekarang
            </button>
          </form>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {products.map((p) => {
          const published = p.variants.filter((v) => v.status === "PUBLISHED").length;
          const minPrice = Math.min(...p.variants.map((v) => v.sellPrice), Number.MAX_SAFE_INTEGER);
          const stock = p.variants.reduce((n, v) => n + (v.supplierVariation?.stockCache ?? v.manualStock ?? 0), 0);
          const badge =
            p.status === "PUBLISHED"
              ? "bg-tone-ok-bg text-ok"
              : p.status === "BLOCKED"
                ? "bg-tone-danger-bg text-danger"
                : p.status === "HIDDEN"
                  ? "bg-tone-warn-bg text-warn"
                  : "bg-surface-2 text-muted";
          return (
            <div key={p.id} className="glass rounded-2xl px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${badge}`}>{p.status}</span>
                    <p className="truncate text-[15px] font-bold">{p.title}</p>
                  </div>
                  <p className="mt-1 text-[12px] text-muted">
                    {p.category.name} · {p.variants.length} varian ({published} publik) · stok {stock} · dari{" "}
                    {Number.isFinite(minPrice) ? rupiah(minPrice) : "—"}
                    {p.blockedReason ? ` · ${p.blockedReason}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link href={`/admin/katalog/${p.id}`} className="btn-ghost h-9 px-3.5 text-[12.5px]">
                    Kelola
                  </Link>
                  {p.status !== "PUBLISHED" ? (
                    <form action={setProductStatus}>
                      <input suppressHydrationWarning type="hidden" name="productId" value={p.id} />
                      <input suppressHydrationWarning type="hidden" name="status" value="PUBLISHED" />
                      <button suppressHydrationWarning type="submit" className="btn-primary h-9 px-3.5 text-[12.5px]">
                        Publikasikan
                      </button>
                    </form>
                  ) : (
                    <form action={setProductStatus}>
                      <input suppressHydrationWarning type="hidden" name="productId" value={p.id} />
                      <input suppressHydrationWarning type="hidden" name="status" value="HIDDEN" />
                      <button suppressHydrationWarning type="submit" className="btn-ghost h-9 px-3.5 text-[12.5px]">
                        Sembunyikan
                      </button>
                    </form>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
