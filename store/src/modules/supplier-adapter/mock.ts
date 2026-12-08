import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  balanceResponseSchema,
  orderResponseSchema,
  productsResponseSchema,
  type OrderOutcome,
  type SupplierAdapter,
  type SupplierProductRaw,
} from "./types";

/**
 * Adapter mock untuk development, staging, dan tes otomatis (D-60).
 * Sumber data: fixture respons nyata GET /products. Tidak pernah membeli
 * stok sungguhan. Perilaku order:
 *  - stok tersimpan cukup -> SUCCESS dengan akun demo
 *  - stok 0 -> OUT_OF_STOCK
 *  - nama variasi tidak dikenal -> NEEDS_REVIEW (meniru 400/404)
 *  - environment PREMIUMISME_MOCK_FORCE=RECONCILING meniru timeout untuk tes rekonsiliasi
 */
export class MockSupplierAdapter implements SupplierAdapter {
  readonly name = "mock";
  private readonly fixturePath: string;
  private products: SupplierProductRaw[] | null = null;

  constructor(fixturePath?: string) {
    this.fixturePath =
      fixturePath ??
      process.env.PREMIUMISME_FIXTURE_PATH ??
      path.resolve("..", "fixtures", "premiumisme", "products.sample.json");
  }

  async ping(): Promise<boolean> {
    await this.load();
    return true;
  }

  async getProducts(): Promise<SupplierProductRaw[]> {
    return this.load();
  }

  async getBalance(): Promise<number> {
    return 5_000_000;
  }

  async createOrder(input: {
    externalProductId: string;
    variationName: string;
    quantity: number;
  }): Promise<OrderOutcome> {
    if (process.env.PREMIUMISME_MOCK_FORCE === "RECONCILING") return { kind: "RECONCILING" };
    const products = await this.load();
    const product = products.find((p) => p.id === input.externalProductId);
    if (!product) return { kind: "NEEDS_REVIEW", httpStatus: 404 };
    const variation = product.variasi.find((v) => v.nama === input.variationName);
    if (!variation) return { kind: "NEEDS_REVIEW", httpStatus: 400 };
    if (variation.stok < input.quantity) return { kind: "OUT_OF_STOCK" };

    const accounts = Array.from(
      { length: input.quantity },
      (_, i) =>
        `mock.${product.id}.${i + 1}@mailbox.id|Pass${Math.floor(1000 + Math.random() * 9000)}`,
    );
    return { kind: "SUCCESS", transactionId: `MOCK-${Date.now()}`, accounts };
  }

  private async load(): Promise<SupplierProductRaw[]> {
    if (this.products) return this.products;
    const text = await readFile(this.fixturePath, "utf8");
    const parsed = productsResponseSchema.parse(JSON.parse(text));
    this.products = parsed.data;
    return this.products;
  }
}

/** Utilitas tes: validasi bentuk respons order/balance terhadap skema. */
export function parseOrderResponse(body: unknown) {
  return orderResponseSchema.parse(body);
}

export function parseBalanceResponse(body: unknown) {
  return balanceResponseSchema.parse(body);
}
