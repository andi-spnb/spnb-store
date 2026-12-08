import {
  balanceResponseSchema,
  orderResponseSchema,
  productsResponseSchema,
  type OrderOutcome,
  type SupplierAdapter,
} from "./types";

const DEFAULT_TIMEOUT_MS = 60_000; // docs/02 bagian 7.2: batas waktu POST /order sengaja panjang

function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`Environment ${key} wajib diisi untuk adapter Premiumisme`);
  return value;
}

/**
 * Adapter Premiumisme (produksi). Satu-satunya modul yang boleh memanggil
 * API Premiumisme (docs/03 bagian 3). Tidak ada retry otomatis: timeout dan
 * 5xx menghasilkan RECONCILING sesuai docs/02 bagian 7.4.
 */
export class PremiumismeAdapter implements SupplierAdapter {
  readonly name = "premiumisme";
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;

  constructor(opts?: { baseUrl?: string; apiKey?: string; timeoutMs?: number }) {
    this.baseUrl = opts?.baseUrl ?? requireEnv("PREMIUMISME_BASE_URL");
    this.apiKey = opts?.apiKey ?? requireEnv("PREMIUMISME_API_KEY");
    this.timeoutMs = opts?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<{ status: number; body: T }> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers: {
        "x-api-key": this.apiKey,
        "content-type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    const json = (await response.json().catch(() => null)) as unknown;
    return { status: response.status, body: json as T };
  }

  async ping(): Promise<boolean> {
    const { status } = await this.request<unknown>("GET", "/ping");
    return status === 200;
  }

  async getProducts() {
    const { status, body } = await this.request<unknown>("GET", "/products");
    if (status !== 200) throw new Error(`GET /products gagal: HTTP ${status}`);
    return productsResponseSchema.parse(body).data;
  }

  async getBalance(): Promise<number> {
    const { status, body } = await this.request<unknown>("GET", "/balance");
    if (status !== 200) throw new Error(`GET /balance gagal: HTTP ${status}`);
    const parsed = balanceResponseSchema.parse(body);
    const value = typeof parsed.data === "number" ? parsed.data : (parsed.data?.balance ?? parsed.balance);
    if (value == null) throw new Error("GET /balance tidak mengembalikan angka saldo");
    return value;
  }

  async createOrder(input: {
    externalProductId: string;
    variationName: string;
    quantity: number;
  }): Promise<OrderOutcome> {
    let status: number;
    let body: unknown;
    try {
      const res = await this.request<unknown>("POST", "/order", {
        // Nama field nyata dari API produksi (7 Des 2026): `product_id`.
        // `product` selalu dibalas HTTP 400 "invalid order payload".
        product_id: input.externalProductId,
        variation: input.variationName,
        quantity: input.quantity,
      });
      status = res.status;
      body = res.body;
    } catch {
      return { kind: "RECONCILING" };
    }

    if (status === 402) return { kind: "WAITING_BALANCE" };
    if (status === 409) return { kind: "OUT_OF_STOCK" };
    if (status === 429) {
      const retryAfter = this.parseRetryAfter(body as { error?: string } | null);
      return { kind: "RATE_LIMITED", retryAfterSec: retryAfter };
    }
    if (status === 401 || status === 403) return { kind: "AUTH_FAILED" };
    if (status >= 500) return { kind: "RECONCILING" };
    if (status !== 200) {
      // Badan respons disimpan untuk admin: pesan galat seperti
      // "invalid order payload" tidak boleh hilang.
      return { kind: "NEEDS_REVIEW", httpStatus: status, body };
    }

    const parsed = orderResponseSchema.safeParse(body);
    if (!parsed.success) return { kind: "NEEDS_REVIEW", httpStatus: status };
    const { transaction_id, accounts } = parsed.data.data;
    // Sukses hanya bila jumlah akun = quantity; selisih -> NEEDS_REVIEW (docs/02 bagian 7.3)
    return accounts.length === input.quantity
      ? { kind: "SUCCESS", transactionId: transaction_id, accounts }
      : { kind: "PARTIAL", transactionId: transaction_id, accounts };
  }

  private parseRetryAfter(body: { error?: string } | null): number | null {
    const text = body?.error ?? "";
    const seconds = Number(text);
    return Number.isFinite(seconds) && seconds > 0 ? seconds : null;
  }
}
