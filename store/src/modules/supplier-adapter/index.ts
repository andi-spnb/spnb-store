import { PremiumismeAdapter } from "./premiumisme";
import { MockSupplierAdapter } from "./mock";
import type { SupplierAdapter } from "./types";

export type { SupplierAdapter, OrderOutcome, SupplierProductRaw } from "./types";

/**
 * Pabrik adapter supplier (D-60). Satu-satunya tempat adapter dipilih;
 * hanya worker yang boleh memakai implementasi Premiumisme.
 */
export function createSupplierAdapter(): SupplierAdapter {
  const mode = process.env.SUPPLIER_MODE ?? "mock";
  if (mode === "premiumisme") return new PremiumismeAdapter();
  return new MockSupplierAdapter();
}
