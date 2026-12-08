import type { WhatsAppAdapter } from "./types";

/** Adapter mock: pesan dicetak ke log server, tidak dikirim ke mana pun. */
export class MockWhatsAppAdapter implements WhatsAppAdapter {
  readonly name = "mock";

  async send(targetE164: string, message: string) {
    console.log(`[wa:mock] ke=${targetE164} pesan="${message}"`);
    return { ok: true, providerMessageId: `mock-${Date.now()}` };
  }
}
