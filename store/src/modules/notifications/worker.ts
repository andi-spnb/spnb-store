import { prisma } from "../../lib/prisma";
import { createWhatsAppAdapter, renderTemplate } from "./index";

// Pengirim antrean notifications (docs/03 bagian 5.7):
// - target dari users.phone_e164; kosong / wa_opt_in false -> SKIPPED
// - gagal dikirim ulang terbatas (default 3), tidak menggagalkan pesanan
// - pesan tidak pernah memuat kredensial

const MAX_ATTEMPTS = 3;

export async function drainNotifications(limit = 20): Promise<{ sent: number; failed: number; skipped: number }> {
  const adapter = createWhatsAppAdapter();
  const queued = await prisma.notification.findMany({
    where: { status: "QUEUED", channel: "WHATSAPP", attempts: { lt: MAX_ATTEMPTS } },
    orderBy: { createdAt: "asc" },
    take: limit,
    include: { user: { select: { phoneE164: true, waOptIn: true } } },
  });

  let sent = 0;
  let failed = 0;
  let skipped = 0;

  for (const n of queued) {
    const payload = (n.payload ?? {}) as Record<string, string>;
    const target = n.user.phoneE164;

    if (!target || !n.user.waOptIn) {
      await prisma.notification.update({
        where: { id: n.id },
        data: { status: "SKIPPED", error: target ? "wa_opt_in false" : "nomor WhatsApp kosong" },
      });
      skipped += 1;
      continue;
    }

    const message = renderTemplate(n.template, payload);
    const result = await adapter.send(target, message);

    if (result.ok) {
      await prisma.notification.update({
        where: { id: n.id },
        data: { status: "SENT", providerMessageId: result.providerMessageId ?? null, attempts: { increment: 1 } },
      });
      sent += 1;
    } else {
      const attempts = n.attempts + 1;
      await prisma.notification.update({
        where: { id: n.id },
        data: { status: attempts >= MAX_ATTEMPTS ? "FAILED" : "QUEUED", attempts, error: result.error ?? "gagal" },
      });
      failed += 1;
    }
  }

  return { sent, failed, skipped };
}
