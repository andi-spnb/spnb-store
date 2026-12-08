import { prisma } from "../../lib/prisma";
import { encryptString } from "../../lib/vault";
import { createPaymentAdapter } from "../payment-doku";
import { processOrderFulfillment } from "../fulfillment/process";
import { drainNotifications } from "../notifications/worker";
import { deductStockForOrder, releaseHoldsForOrder } from "../stock/holds";
import type { QrStatus } from "../payment-doku";

// Notify-then-verify (D-41): status PAID hanya ditetapkan setelah Query QRIS
// mengonfirmasi sukses dan nominal sama, dalam satu transaksi yang juga
// mengubah order dan item serta mencatat order_events.

export async function queryAndMaybeMarkPaid(orderNo: string): Promise<{ orderStatus: string; paymentStatus: string }> {
  const order = await prisma.order.findUnique({
    where: { orderNo },
    include: { payments: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  if (!order) throw new Error("Pesanan tidak ditemukan");
  const payment = order.payments[0];
  if (!payment) throw new Error("Pembayaran tidak ditemukan");

  const now = new Date();
  const waiting = payment.status === "PENDING" || payment.status === "CREATED";
  if (!waiting) return { orderStatus: order.status, paymentStatus: payment.status };

  const expired = Boolean(payment.expiresAt && payment.expiresAt < now);

  // Query ke penyedia SELALU dijalankan sebelum menyatakan kedaluwarsa. Pembeli
  // bisa membayar di detik terakhir lalu menutup halaman; tanpa query ini uangnya
  // sudah masuk tetapi pesanan ditandai kedaluwarsa (bug 7 Des 2026).
  let result: QrStatus | null = null;
  if (payment.dokuReferenceNo) {
    // Batas laju query 4 detik, kecuali saat kedaluwarsa: satu query penentu.
    const throttled = Boolean(payment.lastQueryAt && now.getTime() - payment.lastQueryAt.getTime() < 4_000);
    if (!throttled || expired) {
      const adapter = createPaymentAdapter();
      result = await adapter
        .queryQr(payment.partnerReferenceNo, payment.dokuReferenceNo)
        .catch(() => ({ status: "PENDING" }) as QrStatus);
      await prisma.payment.update({
        where: { id: payment.id },
        data: { lastQueryAt: new Date(), lastQueryRaw: (result.raw ?? {}) as object },
      });
    }
  }

  if (result?.status === "PAID") {
    // D-41: nominal harus sama; selisih masuk review, bukan pemenuhan.
    if (result.amountIdr != null && result.amountIdr !== payment.amount) {
      await prisma.$transaction([
        prisma.payment.update({ where: { id: payment.id }, data: { status: "MISMATCH" } }),
        prisma.orderEvent.create({
          data: {
            orderId: order.id,
            type: "PAYMENT_MISMATCH",
            toStatus: order.status,
            actorType: "SYSTEM",
            note: `Nominal bayar ${result.amountIdr} != tagihan ${payment.amount}`,
          },
        }),
        prisma.alert.create({
          data: { severity: "CRITICAL", type: "PAYMENT_MISMATCH", message: `Pesanan ${orderNo}: nominal tidak cocok`, dedupeKey: `mismatch:${orderNo}` },
        }),
      ]);
      return { orderStatus: order.status, paymentStatus: "MISMATCH" };
    }

    await markPaid(order, payment.id, result);
    return { orderStatus: "PAID", paymentStatus: "PAID" };
  }

  // Kedaluwarsa: batalkan QR lalu tandai EXPIRED (D-43). Stok kembali bisa dijual (D-79).
  if (expired) {
    const adapter = createPaymentAdapter();
    if (payment.dokuReferenceNo) {
      await adapter.cancelQr(payment.partnerReferenceNo, payment.dokuReferenceNo).catch(() => {});
    }
    await prisma.$transaction([
      prisma.payment.update({ where: { id: payment.id }, data: { status: "EXPIRED" } }),
      prisma.order.update({ where: { id: order.id }, data: { status: "PAYMENT_EXPIRED" } }),
      prisma.orderEvent.create({
        data: { orderId: order.id, type: "PAYMENT_EXPIRED", toStatus: "PAYMENT_EXPIRED", actorType: "SYSTEM" },
      }),
    ]);
    await releaseHoldsForOrder(order.id);
    return { orderStatus: "PAYMENT_EXPIRED", paymentStatus: "EXPIRED" };
  }

  return { orderStatus: order.status, paymentStatus: payment.status };
}

async function markPaid(
  order: { id: string; orderNo: string },
  paymentId: string,
  result: QrStatus,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    // Compare-and-set: hanya dari PENDING (idempoten).
    const updated = await tx.payment.updateMany({
      where: { id: paymentId, status: "PENDING" },
      data: {
        status: "PAID",
        paidAt: result.paidAt ?? new Date(),
        feeAmount: result.feeAmount ?? null,
        approvalCodeEnc: result.approvalCode ? encryptString(result.approvalCode) : null,
        issuerName: result.issuerName ?? null,
      },
    });
    if (updated.count === 0) return;

    // Stok yang ditahan kini menjadi milik pesanan ini: tahanan ditutup dan
    // stok mentah dikurangi agar unit tidak tampil tersedia lagi (D-79).
    await tx.stockHold.updateMany({
      where: { orderId: order.id, status: "ACTIVE" },
      data: { status: "CONSUMED", closedAt: new Date() },
    });
    await deductStockForOrder(tx, order.id);

    await tx.order.update({ where: { id: order.id }, data: { status: "PAID", paidAt: new Date() } });
    await tx.orderItem.updateMany({
      where: { orderId: order.id, status: "AWAITING_PAYMENT" },
      data: { status: "QUEUED" },
    });
    await tx.orderEvent.createMany({
      data: [
        { orderId: order.id, type: "PAYMENT_PAID", toStatus: "PAID", actorType: "SYSTEM", note: `Dikonfirmasi lewat Query QRIS (${result.approvalCode ?? "-"})` },
        { orderId: order.id, type: "ITEMS_QUEUED", toStatus: "PAID", actorType: "SYSTEM" },
      ],
    });
    const target = await tx.order.findUniqueOrThrow({ where: { id: order.id }, select: { userId: true, total: true } });
    await tx.notification.create({
      data: {
        userId: target.userId,
        channel: "WHATSAPP",
        template: "ORDER_PAID",
        payload: { orderNo: order.orderNo, total: String(target.total) },
      },
    });
  });

  // Pemenuhan dipicu setelah transaksi commit (di produksi lewat antrean worker).
  await processOrderFulfillment(order.id).catch(async (error) => {
    await prisma.alert.create({
      data: { severity: "CRITICAL", type: "FULFILLMENT_ERROR", message: `Pesanan ${order.orderNo}: ${String(error)}` },
    });
  });
  await drainNotifications().catch(() => {});
}
