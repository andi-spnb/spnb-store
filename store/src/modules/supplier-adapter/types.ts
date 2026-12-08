import { z } from "zod";

// Kontrak respons nyata Premiumisme (docs/02-integrasi-premiumisme.md):
// field katalog berbahasa Indonesia (nama/deskripsi/terjual/stok/variasi),
// field order berbahasa Inggris. Validasi ketat untuk field wajib, longgar
// untuk field tambahan (passthrough).

export const supplierVariationSchema = z
  .object({
    nama: z.string().min(1),
    harga: z.number().int().nonnegative(),
    stok: z.number().int().nonnegative(),
  })
  .passthrough();

export const supplierProductSchema = z
  .object({
    id: z.string().min(1),
    nama: z.string().min(1),
    deskripsi: z.string(),
    stok: z.number().int().nonnegative(),
    terjual: z.number().int().nonnegative(),
    variasi: z.array(supplierVariationSchema).min(1),
  })
  .passthrough();

export const productsResponseSchema = z
  .object({
    success: z.boolean(),
    data: z.array(supplierProductSchema),
  })
  .passthrough();

// Bentuk nyata produksi (7 Des 2026): {"success":true,"balance":1000}.
// Dokumen menyebut angka di dalam `data`, jadi keduanya diterima.
export const balanceResponseSchema = z
  .object({
    success: z.boolean().optional(),
    balance: z.number().optional(),
    data: z
      .union([z.number(), z.object({ balance: z.number() }).passthrough()])
      .optional(),
  })
  .passthrough();

export const orderResponseSchema = z
  .object({
    success: z.boolean(),
    data: z
      .object({
        transaction_id: z.string().min(1),
        accounts: z.array(z.string().min(1)),
        total: z.number().int().nonnegative().optional(),
        unit_price: z.number().int().nonnegative().optional(),
      })
      .passthrough(),
  })
  .passthrough();

export type SupplierProductRaw = z.infer<typeof supplierProductSchema>;
export type SupplierVariationRaw = z.infer<typeof supplierVariationSchema>;
export type OrderResponseRaw = z.infer<typeof orderResponseSchema>;
export type BalanceResponseRaw = z.infer<typeof balanceResponseSchema>;

/** Klasifikasi hasil POST /order sesuai docs/02 bagian 7.4. */
export type OrderOutcome =
  | { kind: "SUCCESS"; transactionId: string; accounts: string[] }
  | { kind: "PARTIAL"; transactionId: string; accounts: string[] } // sukses tapi jumlah akun != quantity
  | { kind: "WAITING_BALANCE" } // 402
  | { kind: "OUT_OF_STOCK" } // 409
  | { kind: "RATE_LIMITED"; retryAfterSec: number | null } // 429
  | { kind: "RECONCILING" } // timeout, 5xx, koneksi putus
  | { kind: "NEEDS_REVIEW"; httpStatus: number | null; body?: unknown } // 400, 404, bentuk tak valid
  | { kind: "AUTH_FAILED" }; // 401, 403

export interface SupplierAdapter {
  readonly name: string;
  ping(): Promise<boolean>;
  getProducts(): Promise<SupplierProductRaw[]>;
  getBalance(): Promise<number>;
  createOrder(input: {
    externalProductId: string;
    variationName: string;
    quantity: number;
  }): Promise<OrderOutcome>;
}
