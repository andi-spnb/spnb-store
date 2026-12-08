// Rumus harga D-19: harga jual wajib menutup modal + biaya tetap QRIS + margin
// minimum, lalu dibulatkan ke atas ke kelipatan tertentu. Harga di bawah
// minimum ditandai BELOW_MARGIN dan tidak boleh dipublikasikan tanpa
// konfirmasi eksplisit admin (FR-ADM-02).
//
// Nilai default sama dengan nilai awal app_settings (lihat prisma/seed.ts).

export type PricingParams = {
  /** Bagian harga jual yang benar-benar diterima setelah biaya QRIS (0.993 = biaya 0.7%). */
  feeRate: number;
  /** Biaya tetap per transaksi dalam rupiah. */
  feeFixed: number;
  /** Margin minimum sebagai fraksi dari modal (0.15 = 15%). */
  marginMin: number;
  /** Kelipatan pembulatan harga jual. */
  roundingStep: number;
};

export type MarkupOverride = { mode: "PERCENT" | "FIXED"; value: number };

export const PRICING_DEFAULTS: PricingParams = {
  feeRate: 0.993,
  feeFixed: 500,
  marginMin: 0.15,
  roundingStep: 100,
};

const roundTo = (value: number, step: number) => Math.ceil(value / step) * step;

/** Harga jual minimum agar modal + biaya + margin tercukupi setelah pembulatan. */
export function minimumSellPrice(cost: number, p: PricingParams = PRICING_DEFAULTS): number {
  if (!Number.isFinite(cost) || cost < 0) return 0;
  const feeCovered = Math.ceil((cost + p.feeFixed) / p.feeRate);
  const marginFloor = Math.ceil(cost * (1 + p.marginMin));
  return roundTo(Math.max(feeCovered, marginFloor), p.roundingStep);
}

/** Cek kelayakan harga jual (misal hasil override admin). */
export function priceCheck(cost: number, sellPrice: number, p: PricingParams = PRICING_DEFAULTS): "OK" | "BELOW_MARGIN" {
  return sellPrice >= minimumSellPrice(cost, p) ? "OK" : "BELOW_MARGIN";
}

/** Harga jual final sebuah variasi: override admin bila ada, selain itu rumus default. */
export function computeSellPrice(
  cost: number,
  override?: MarkupOverride | null,
  p: PricingParams = PRICING_DEFAULTS,
): { sellPrice: number; priceCheck: "OK" | "BELOW_MARGIN" } {
  if (override && Number.isFinite(override.value) && override.value >= 0) {
    const base =
      override.mode === "PERCENT" ? Math.ceil(cost * (1 + override.value / 100)) : cost + override.value;
    const sellPrice = roundTo(base, p.roundingStep);
    return { sellPrice, priceCheck: priceCheck(cost, sellPrice, p) };
  }
  return { sellPrice: minimumSellPrice(cost, p), priceCheck: "OK" };
}
