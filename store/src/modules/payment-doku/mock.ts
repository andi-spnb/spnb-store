import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { PaymentAdapter, QrRequest, QrResult, QrStatus } from "./types";

// Adapter pembayaran mock: QR berisi penanda simulasi. Status PAID hanya jika
// referensi ditandai lewat markMockPaid (dipakai tombol simulasi di halaman
// bayar saat PAYMENT_MODE=mock) atau env DOKU_MOCK_PAY=always.
// Penanda disimpan sebagai file agar lintas route handler (modul Next.js
// terisolasi per route di dev).

const mockDir = path.join(process.cwd(), ".mock-paid");

export function markMockPaid(partnerReferenceNo: string) {
  mkdirSync(mockDir, { recursive: true });
  writeFileSync(path.join(mockDir, partnerReferenceNo), "1");
}

function isMarkedPaid(partnerReferenceNo: string): boolean {
  return existsSync(path.join(mockDir, partnerReferenceNo));
}

export function isMockMode() {
  return (process.env.PAYMENT_MODE ?? "mock") !== "doku";
}

export class MockPaymentAdapter implements PaymentAdapter {
  readonly name = "mock";

  async ping(): Promise<boolean> {
    return isMockMode();
  }

  async generateQr(req: QrRequest): Promise<QrResult> {
    return {
      referenceNo: `MOCKQR-${Date.now()}`,
      qrContent: `MOCKQRIS:${req.partnerReferenceNo}:${req.amountIdr}`,
      expiresAt: req.validityPeriod,
    };
  }

  async queryQr(partnerReferenceNo: string): Promise<QrStatus> {
    if (isMarkedPaid(partnerReferenceNo) || process.env.DOKU_MOCK_PAY === "always") {
      return { status: "PAID", paidAt: new Date(), feeAmount: 0, approvalCode: "MOCK", amountIdr: undefined };
    }
    return { status: "PENDING" };
  }

  async cancelQr(): Promise<void> {}
}
