// Kontrak adapter pembayaran QRIS (docs/01): Direct API SNAP DOKU.
// Implementasi mock untuk dev/tes; implementasi DOKU untuk sandbox/produksi
// (belum terverifikasi di sandbox, U-14 s.d. U-22).

export type QrRequest = {
  partnerReferenceNo: string; // "SPNB-..." unik, maks 64
  amountIdr: number; // integer rupiah
  validityPeriod: Date; // D-40: selalu dikirim
};

export type QrResult = {
  referenceNo: string; // ID dari DOKU
  qrContent: string;
  expiresAt: Date;
};

export type QrStatus = {
  status: "PENDING" | "PAID" | "EXPIRED" | "CANCELLED" | "FAILED" | "MISMATCH";
  amountIdr?: number;
  paidAt?: Date;
  feeAmount?: number;
  approvalCode?: string;
  issuerName?: string;
  raw?: unknown;
};

export interface PaymentAdapter {
  readonly name: string;
  ping?(): Promise<boolean>;
  generateQr(req: QrRequest): Promise<QrResult>;
  queryQr(partnerReferenceNo: string, referenceNo: string): Promise<QrStatus>;
  cancelQr(partnerReferenceNo: string, referenceNo: string): Promise<void>;
}
