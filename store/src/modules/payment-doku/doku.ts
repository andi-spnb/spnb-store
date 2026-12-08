import { createHmac, createSign, createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import type { PaymentAdapter, QrRequest, QrResult, QrStatus } from "./types";

/**
 * Adapter DOKU QRIS Direct API (SNAP) sesuai docs/01 bagian 3-6.
 * Status: mengikuti dokumentasi; BELUM diverifikasi di sandbox
 * (U-14 s.d. U-22). Jangan dipakai produksi sebelum tes sandbox lolos.
 */
export class DokuAdapter implements PaymentAdapter {
  readonly name = "doku";
  private token: { value: string; expiresAt: number } | null = null;
  private inflightToken: Promise<string> | null = null;

  private get baseUrl() {
    return process.env.DOKU_BASE_URL ?? "https://api-sandbox.doku.com";
  }
  private get clientId() {
    return env("DOKU_CLIENT_ID");
  }
  private get secretKey() {
    return env("DOKU_SECRET_KEY");
  }
  private get merchantId() {
    return env("DOKU_MERCHANT_ID");
  }
  private get terminalId() {
    return env("DOKU_TERMINAL_ID");
  }

  // D-47: token di-cache, pembaruan single-flight.
  private async getToken(): Promise<string> {
    if (this.token && Date.now() < this.token.expiresAt - 30_000) return this.token.value;
    if (this.inflightToken) return this.inflightToken;
    this.inflightToken = (async () => {
      const timestamp = isoTimestamp();
      const stringToSign = `${this.clientId}|${timestamp}`;
      const signature = createSign("RSA-SHA256").update(stringToSign).sign(readPrivateKey(), "base64");
      const res = await fetch(`${this.baseUrl}/authorization/v1/access-token/b2b`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-client-key": this.clientId,
          "x-timestamp": timestamp,
          "x-signature": signature,
        },
        body: JSON.stringify({ grantType: "client_credentials" }),
      });
      const body = (await res.json()) as { accessToken?: string; expiresIn?: string };
      if (!res.ok || !body.accessToken) throw new Error(`Get token B2B gagal: HTTP ${res.status}`);
      const expiresIn = Number(body.expiresIn ?? 900) * 1000;
      this.token = { value: body.accessToken, expiresAt: Date.now() + expiresIn };
      this.inflightToken = null;
      return body.accessToken;
    })();
    return this.inflightToken;
  }

  private async request<T>(path: string, body: unknown): Promise<{ status: number; body: T }> {
    const token = await this.getToken();
    const timestamp = isoTimestamp();
    const externalId = externalIdGenerator();
    const endpoint = `${this.baseUrl}${path}`;
    const bodyHash = createHash("sha256").update(JSON.stringify(body)).digest("hex").toLowerCase();
    // Signature SNAP memakai path relatif, BUKAN URL lengkap. Memakai URL
    // lengkap membuat DOKU membalas "Unauthorized . Signature Not Match"
    // (terverifikasi 7 Des 2026 lewat endpoint query).
    const component = `POST:${path}:${token}:${bodyHash}:${timestamp}`;
    const signature = createHmac("sha512", this.secretKey).update(component).digest("base64");
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-partner-id": this.clientId,
        "x-external-id": externalId,
        "x-timestamp": timestamp,
        "x-signature": signature,
        authorization: `Bearer ${token}`,
        "channel-id": "H2H",
      },
      body: JSON.stringify(body),
    });
    return { status: res.status, body: (await res.json()) as T };
  }

  /** Cek kredensial: berhasil bila token B2B bisa diambil. */
  async ping(): Promise<boolean> {
    await this.getToken();
    return true;
  }

  async generateQr(req: QrRequest): Promise<QrResult> {
    const { status, body } = await this.request<Record<string, any>>(
      "/snap-adapter/b2b/v1.0/qr/qr-mpm-generate",
      {
        partnerReferenceNo: req.partnerReferenceNo,
        amount: { value: `${req.amountIdr}.00`, currency: "IDR" },
        merchantId: this.merchantId,
        terminalId: this.terminalId,
        validityPeriod: snapTimestamp(req.validityPeriod),
        additionalInfo: { postalCode: process.env.DOKU_POSTAL_CODE ?? "10110", feeType: "1" },
      },
    );
    if (status !== 200 || !body?.qrContent) {
      throw new Error(`Generate QRIS gagal: ${body?.responseMessage ?? `HTTP ${status}`}`);
    }
    return {
      referenceNo: body.referenceNo,
      qrContent: body.qrContent,
      expiresAt: body.additionalInfo?.validityPeriod
        ? new Date(body.additionalInfo.validityPeriod)
        : req.validityPeriod,
    };
  }

  async queryQr(partnerReferenceNo: string, referenceNo: string): Promise<QrStatus> {
    const { status, body } = await this.request<Record<string, any>>(
      "/snap-adapter/b2b/v1.0/qr/qr-mpm-query",
      {
        originalReferenceNo: referenceNo,
        originalPartnerReferenceNo: partnerReferenceNo,
        serviceCode: "47",
        merchantId: this.merchantId,
      },
    );
    if (status !== 200) return { status: "FAILED", raw: body };

    // Nilai nyata dari produksi (diverifikasi 7 Des 2026):
    //   03 = Pending, 05 = Canceled, 00 = Success.
    // Pemetaan lama salah: 03 dianggap kedaluwarsa dan 05 dianggap menunggu,
    // sehingga QR yang baru dibuat langsung ditutup dan QR yang dibatalkan
    // tampak masih bisa dibayar.
    const code = String(body.latestTransactionStatus ?? "").toUpperCase();
    const desc = String(body.transactionStatusDesc ?? "").toLowerCase();
    const amountIdr = body.amount?.value != null ? Math.round(Number(body.amount.value)) : undefined;

    if (code === "00" || desc.includes("success")) {
      return {
        status: "PAID",
        paidAt: body.paidTime ? new Date(body.paidTime) : body.transactionDate ? new Date(body.transactionDate) : undefined,
        feeAmount: body.feeAmount != null ? Math.round(Number(body.feeAmount)) : body.totalAmount?.value != null ? Math.round(Number(body.totalAmount.value) - Number(body.amount?.value ?? 0)) : undefined,
        amountIdr,
        approvalCode: body.additionalInfo?.approvalCode,
        issuerName: body.additionalInfo?.issuerName,
        raw: body,
      };
    }

    if (code === "05" || desc.includes("cancel") || desc.includes("expire")) {
      return { status: "EXPIRED", raw: body };
    }

    // 03 = Pending, dan nilai tak dikenal juga diperlakukan menunggu. Lebih aman
    // membiarkan QR hidup daripada membatalkannya saat pembeli sedang membayar.
    return { status: "PENDING", raw: body };
  }

  async cancelQr(partnerReferenceNo: string, referenceNo: string): Promise<void> {
    await this.request("/snap-adapter/b2b/v1.0/qr/qr-expire", {
      partnerReferenceNo,
      referenceNo,
      merchantId: this.merchantId,
    });
  }
}

function env(key: string): string {
  const v = process.env[key];
  if (!v) throw new Error(`Environment ${key} wajib diisi untuk PAYMENT_MODE=doku`);
  return v;
}

function readPrivateKey(): string {
  const path = process.env.DOKU_PRIVATE_KEY_PATH ?? "../certs/doku_private_key.pem";
  return readFileSync(path, "utf8");
}

/** Format waktu SNAP: `YYYY-MM-DDTHH:mm:ss+07:00`, tanpa milidetik dan bukan `Z`. */
function snapTimestamp(date: Date): string {
  return new Date(date.getTime() + 7 * 3600_000).toISOString().slice(0, 19) + "+07:00";
}

function isoTimestamp(): string {
  // D-49: zona waktu +07:00.
  return new Date(Date.now() + 7 * 3600_000).toISOString().replace("Z", "+07:00");
}

// D-46 + D-51: numerik monoton unik per hari, ruang nama terpisah dari situs lain.
let lastExternalId = 0;
function externalIdGenerator(): string {
  let candidate = Date.now();
  if (candidate <= lastExternalId) candidate = lastExternalId + 1;
  lastExternalId = candidate;
  return String(candidate);
}

export function createDokuAdapter(): DokuAdapter {
  return new DokuAdapter();
}
