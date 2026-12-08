// Kontrak adapter WhatsApp (docs/decisions/whatsapp.md): gateway dibuat
// sendiri, penyedia pihak ketiga bebas. Pesan tidak pernah memuat kredensial.

export interface WhatsAppAdapter {
  readonly name: string;
  send(targetE164: string, message: string): Promise<{ ok: boolean; providerMessageId?: string; error?: string }>;
}

const baseUrl = () => process.env.APP_BASE_URL ?? "http://localhost:3010";

export const TEMPLATES: Record<string, (p: Record<string, string>) => string> = {
  ORDER_PAID: (p) =>
    `Pesanan ${p.orderNo} sudah dibayar (Rp${p.total}). Kami proses sekarang. Pantau status: ${baseUrl()}/pesanan/${p.orderNo}`,
  ITEM_DELIVERED: (p) =>
    `Pesanan ${p.orderNo}: ${p.title} terkirim. Ambil kredensial di ${baseUrl()}/pesanan/${p.orderNo}`,
  ORDER_COMPLETED: (p) =>
    `Pesanan ${p.orderNo} selesai. Terima kasih sudah berbelanja di SPNB DIGITAL.`,
};

export function renderTemplate(template: string, payload: Record<string, string>): string {
  const fn = TEMPLATES[template];
  if (!fn) return `${template}: ${JSON.stringify(payload)}`;
  return fn(payload);
}
