import { MockPaymentAdapter } from "./mock";
import { DokuAdapter } from "./doku";
import type { PaymentAdapter } from "./types";

export type { PaymentAdapter, QrRequest, QrResult, QrStatus } from "./types";

export function createPaymentAdapter(): PaymentAdapter {
  const mode = process.env.PAYMENT_MODE ?? "mock";
  if (mode === "doku") return new DokuAdapter();
  return new MockPaymentAdapter();
}
