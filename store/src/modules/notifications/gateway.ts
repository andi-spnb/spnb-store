import type { WhatsAppAdapter } from "./types";

/**
 * Adapter gateway WhatsApp milik sendiri (docs/decisions/whatsapp.md).
 * Kontrak: POST {target, message} + Authorization Bearer token; sukses = HTTP 200.
 */
export class GatewayWhatsAppAdapter implements WhatsAppAdapter {
  readonly name = "gateway";
  private readonly baseUrl = process.env.WA_BASE_URL ?? "http://127.0.0.1:8900/send";
  private readonly token = process.env.WA_API_TOKEN ?? "";

  async send(targetE164: string, message: string) {
    if (!this.token) return { ok: false, error: "WA_API_TOKEN belum diisi" };
    try {
      const res = await fetch(this.baseUrl, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${this.token}` },
        body: JSON.stringify({ target: targetE164, message }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
      const body = (await res.json().catch(() => ({}))) as { id?: string; messageId?: string };
      return { ok: true, providerMessageId: body.id ?? body.messageId };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : String(error) };
    }
  }
}
