import { GatewayWhatsAppAdapter } from "./gateway";
import { MockWhatsAppAdapter } from "./mock";
import type { WhatsAppAdapter } from "./types";

export type { WhatsAppAdapter } from "./types";
export { renderTemplate, TEMPLATES } from "./types";

export function createWhatsAppAdapter(): WhatsAppAdapter {
  const mode = process.env.WA_PROVIDER ?? "mock";
  if (mode === "gateway") return new GatewayWhatsAppAdapter();
  return new MockWhatsAppAdapter();
}
