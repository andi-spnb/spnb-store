import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { minimumSellPrice } from "@/lib/pricing";
import { saveCategoryMarkup, savePricingSettings } from "../actions";
import { rupiah } from "@/lib/format";

export default async function AdminHarga() {
  const admin = await requireAdmin();

  const settings = await prisma.appSetting.findMany();
  const get = (key: string, fallback: number) => {
    const row = settings.find((s) => s.key === key);
    return row?.value != null ? Number(row.value) : fallback;
  };
  const feeRate = get("fee_rate", 0.993);
  const feeFixed = get("fee_fixed", 500);
  const marginMin = get("margin_min", 0.15);
  const roundingStep = get("rounding_step", 100);

  const [categories, belowMargin] = await Promise.all([
    prisma.category.findMany({ orderBy: { sort: "asc" } }),
    prisma.productVariant.findMany({
      where: { priceCheck: "BELOW_MARGIN" },
      include: { product: true, supplierVariation: true },
      orderBy: { sellPrice: "asc" },
    }),
  ]);

  const isOwner = admin.user.role === "OWNER";

  return (
    <div>
      <h1 className="text-[30px] font-bold tracking-tight">Harga</h1>
      <p className="mt-1.5 text-sm text-muted">
        Aturan D-19: harga = max(ceil(ceil((modal + biaya tetap) / penerimaan) / pembulatan), modal × (1 + margin minimum)).
      </p>

      <form action={savePricingSettings} className="glass mt-6 rounded-3xl p-5">
        <p className="text-sm font-bold">Parameter harga</p>
        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
          <label className="block">
            <span className="mb-1 block text-[11.5px] text-muted">Penerimaan setelah QRIS</span>
            <input suppressHydrationWarning name="fee_rate" type="number" step="0.001" min={0.5} max={1} defaultValue={feeRate} className="field h-11 text-[13.5px]" disabled={!isOwner} />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] text-muted">Biaya tetap (Rp)</span>
            <input suppressHydrationWarning name="fee_fixed" type="number" min={0} defaultValue={feeFixed} className="field h-11 text-[13.5px]" disabled={!isOwner} />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] text-muted">Margin minimum</span>
            <input suppressHydrationWarning name="margin_min" type="number" step="0.01" min={0} max={1} defaultValue={marginMin} className="field h-11 text-[13.5px]" disabled={!isOwner} />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11.5px] text-muted">Pembulatan (Rp)</span>
            <input suppressHydrationWarning name="rounding_step" type="number" min={1} defaultValue={roundingStep} className="field h-11 text-[13.5px]" disabled={!isOwner} />
          </label>
        </div>
        {isOwner ? <button suppressHydrationWarning type="submit" className="btn-primary mt-4 h-10 px-4 text-[13px]">Simpan parameter</button> : <p className="mt-3 text-[11.5px] text-faint">Hanya OWNER.</p>}
      </form>

      <div className="glass mt-4 rounded-3xl p-5">
        <p className="text-sm font-bold">Contoh hitung</p>
        <p className="mt-1.5 text-[13px] text-muted">
          Modal Rp4.000 → harga minimum {rupiah(minimumSellPrice(4000, { feeRate, feeFixed, marginMin, roundingStep }))} · Modal Rp650.000 →{" "}
          {rupiah(minimumSellPrice(650000, { feeRate, feeFixed, marginMin, roundingStep }))}
        </p>
      </div>

      <div className="mt-6">
        <p className="text-sm font-bold">Markup per kategori (default)</p>
        <div className="mt-3 space-y-2.5">
          {categories.map((c) => (
            <form key={c.id} action={saveCategoryMarkup} className="glass flex flex-wrap items-end gap-2.5 rounded-2xl p-4">
              <input suppressHydrationWarning type="hidden" name="categoryId" value={c.id} />
              <p className="min-w-[140px] flex-1 text-[13.5px] font-semibold">{c.name}</p>
              <select suppressHydrationWarning name="mode" defaultValue={c.defaultMarkupMode} className="field h-10 w-[130px] text-[13px]" disabled={!isOwner}>
                <option value="PERCENT" className="bg-surface-solid">Persen (%)</option>
                <option value="FIXED" className="bg-surface-solid">Tetap (Rp)</option>
              </select>
              <input suppressHydrationWarning name="value" type="number" min={0} defaultValue={c.defaultMarkupValue} className="field h-10 w-[110px] text-[13px]" disabled={!isOwner} />
              {isOwner ? <button suppressHydrationWarning type="submit" className="btn-ghost h-10 px-3.5 text-[12.5px]">Simpan</button> : null}
            </form>
          ))}
        </div>
      </div>

      <div className="mt-6">
        <p className="text-sm font-bold">Di bawah margin ({belowMargin.length})</p>
        <p className="mt-1 text-[12.5px] text-muted">Override harga admin di bawah minimum. Tidak bisa dibeli pelanggan sampai diperbaiki (D-19).</p>
        <div className="mt-3 space-y-2">
          {belowMargin.length === 0 ? (
            <p className="text-[13px] text-faint">Tidak ada.</p>
          ) : belowMargin.map((v) => (
            <div key={v.id} className="glass flex items-center justify-between rounded-2xl px-4 py-3">
              <p className="text-[13.5px]">
                <span className="font-semibold">{v.product.title}</span> · {v.displayName}
              </p>
              <p className="text-[12.5px] text-warn">
                jual {rupiah(v.sellPrice)} / minimum {rupiah(minimumSellPrice(v.supplierVariation?.cost ?? v.manualCost ?? 0))}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
