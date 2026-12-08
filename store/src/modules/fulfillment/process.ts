import { prisma } from "../../lib/prisma";
import { createSupplierAdapter } from "../supplier-adapter";
import { encryptField, encryptString } from "../../lib/vault";
import { drainNotifications } from "../notifications/worker";

// Pemenuhan (FR-FUL): item QUEUED diproses satu per satu dengan pola outbox
// (docs/02 bagian 7.2): baris supply_attempt SENDING di-commit DULU, baru
// POST /order dikirim sekali. Hasil diklasifikasi sesuai docs/02 bagian 7.4.

export class FulfillmentError extends Error {}

export async function processOrderFulfillment(orderId: string): Promise<void> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: {
        where: { status: { in: ["QUEUED", "RETRY_WAIT"] } },
        include: { variant: { include: { supplierVariation: true } } },
      },
    },
  });
  if (!order) return;

  const adapter = createSupplierAdapter();

  for (const item of order.items) {
    await processItem(adapter, order, item.id);
  }

  // Status akhir pesanan.
  // Kirim notifikasi yang masuk antrean (development: dipanggil langsung;
  // produksi: worker terjadwal).
  await drainNotifications().catch(() => {});

  const items = await prisma.orderItem.findMany({ where: { orderId }, select: { status: true } });
  const all = items.map((i) => i.status);
  const done = all.every((s) => s === "DELIVERED" || s === "REFUNDED");
  const partial = all.some((s) => s === "DELIVERED");
  const nextStatus = done ? "COMPLETED" : partial ? "PARTIALLY_COMPLETED" : null;
  if (nextStatus) {
    await prisma.order.update({
      where: { id: orderId },
      data: { status: nextStatus, completedAt: done ? new Date() : null },
    });
    await prisma.orderEvent.create({
      data: { orderId, type: "ORDER_STATUS", toStatus: nextStatus, actorType: "SYSTEM" },
    });
  }
}

type StockItem = {
  id: string;
  quantity: number;
  variantId: string;
  titleSnapshot: string;
  variant: { product: { warrantyDays: number | null } } | null;
};

/**
 * Kirim otomatis dari stok akun admin (D-88). Klaim dilakukan satu per satu
 * dengan update bersyarat (AVAILABLE -> RESERVED) supaya dua pesanan yang
 * membayar bersamaan tidak merebut akun yang sama. Kurang stok: item kembali
 * ke MANUAL_PENDING, unit pesanan tetap aman karena tahanan stok (D-79).
 */
async function deliverFromStock(
  order: { id: string; orderNo: string; userId: string },
  item: StockItem,
): Promise<void> {
  const claimed: string[] = [];
  while (claimed.length < item.quantity) {
    const candidate = await prisma.stockCredential.findFirst({
      where: { variantId: item.variantId, status: "AVAILABLE", id: { notIn: claimed } },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    });
    if (!candidate) break;
    const claimedRow = await prisma.stockCredential.updateMany({
      where: { id: candidate.id, status: "AVAILABLE" },
      data: { status: "RESERVED" },
    });
    if (claimedRow.count === 1) claimed.push(candidate.id);
  }

  if (claimed.length < item.quantity) {
    if (claimed.length > 0) {
      await prisma.stockCredential.updateMany({
        where: { id: { in: claimed } },
        data: { status: "AVAILABLE" },
      });
    }
    const available = await prisma.stockCredential.count({
      where: { variantId: item.variantId, status: "AVAILABLE" },
    });
    await prisma.$transaction([
      prisma.orderItem.update({ where: { id: item.id }, data: { status: "MANUAL_PENDING" } }),
      prisma.orderEvent.create({
        data: {
          orderId: order.id,
          orderItemId: item.id,
          type: "ITEM_MANUAL_PENDING",
          toStatus: "MANUAL_PENDING",
          actorType: "SYSTEM",
          note: `Stok akun kurang: tersedia ${available} dari ${item.quantity}`,
        },
      }),
    ]);
    if (available === 0) {
      await prisma.alert.create({
        data: { severity: "WARN", type: "STOCK_LOW", message: `Stok akun habis untuk ${item.titleSnapshot}; pesanan ${order.orderNo} menunggu admin` },
      });
    }
    return;
  }

  const fields = await prisma.stockCredential.findMany({
    where: { id: { in: claimed } },
    orderBy: { position: "asc" },
  });

  await prisma.$transaction(async (tx) => {
    for (const [i, field] of fields.entries()) {
      const credential = await tx.deliveredCredential.create({
        data: {
          orderItemId: item.id,
          position: i + 1,
          ciphertext: field.ciphertext,
          nonce: field.nonce,
          keyId: field.keyId,
        },
      });
      await tx.stockCredential.update({
        where: { id: field.id },
        data: { status: "DELIVERED", deliveredCredentialId: credential.id, deliveredAt: new Date() },
      });
    }
    await tx.orderItem.update({
      where: { id: item.id },
      data: {
        status: "DELIVERED",
        deliveredAt: new Date(),
        warrantyExpiresAt: item.variant?.product.warrantyDays
          ? new Date(Date.now() + item.variant.product.warrantyDays * 86_400_000)
          : null,
      },
    });
    await tx.orderEvent.create({
      data: { orderId: order.id, orderItemId: item.id, type: "ITEM_DELIVERED", toStatus: "DELIVERED", actorType: "SYSTEM", note: `Dikirim otomatis dari stok akun (${fields.length})` },
    });
    await tx.notification.create({
      data: { userId: order.userId, channel: "WHATSAPP", template: "ITEM_DELIVERED", payload: { orderNo: order.orderNo, title: item.titleSnapshot } },
    });
  });
}

async function processItem(
  adapter: ReturnType<typeof createSupplierAdapter>,
  order: { id: string; orderNo: string; userId: string },
  itemId: string,
): Promise<void> {
  const item = await prisma.orderItem.findUnique({
    where: { id: itemId },
    include: { variant: { include: { supplierVariation: true, product: true } } },
  });
  if (!item || !item.variant) return;
  if (item.status !== "QUEUED" && item.status !== "RETRY_WAIT") return;

  // Produk stok akun (D-88): kredensial sudah diunggah admin; sistem mengirim
  // sendiri dari stok. Stok kurang => kembali ke admin (MANUAL_PENDING).
  if (item.variant.product.deliveryType === "AUTO_STOCK") {
    await deliverFromStock(order, item);
    return;
  }

  // Produk manual milik pemilik: tidak ada panggilan supplier; admin yang
  // memproses dan mengisi kredensial dari panel. Varian tanpa tautan supplier
  // juga diperlakukan manual, meski produknya bertipe AUTO.
  if (item.variant.product.deliveryType === "MANUAL" || !item.variant.supplierVariation) {
    await prisma.$transaction([
      prisma.orderItem.update({ where: { id: item.id }, data: { status: "MANUAL_PENDING" } }),
      prisma.orderEvent.create({
        data: {
          orderId: order.id,
          orderItemId: item.id,
          type: "ITEM_MANUAL_PENDING",
          toStatus: "MANUAL_PENDING",
          actorType: "SYSTEM",
          note: "Produk manual: diproses admin",
        },
      }),
    ]);
    return;
  }

  // Pola outbox: catat percobaan SENDING dan commit sebelum mengirim (D-64).
  const attempt = await prisma.supplyAttempt.create({
    data: {
      orderItemId: item.id,
      status: "SENDING",
      quantity: item.quantity,
      variationNameSent: item.supplierVariationNameSnapshot,
    },
  });

  const outcome = await adapter.createOrder({
    externalProductId: item.supplierProductIdSnapshot,
    variationName: item.supplierVariationNameSnapshot,
    quantity: item.quantity,
  });

  if (outcome.kind === "SUCCESS") {
    await prisma.$transaction(async (tx) => {
      await tx.supplyAttempt.update({
        where: { id: attempt.id },
        data: {
          status: "SUCCEEDED",
          supplierTransactionId: outcome.transactionId,
          responseRawEnc: encryptString(JSON.stringify({ accounts: outcome.accounts })),
        },
      });
      await tx.orderItem.update({
        where: { id: item.id },
        data: {
          status: "DELIVERED",
          deliveredAt: new Date(),
          warrantyExpiresAt: item.variant?.product.warrantyDays
            ? new Date(Date.now() + item.variant.product.warrantyDays * 86_400_000)
            : null,
        },
      });
      await tx.deliveredCredential.createMany({
        data: outcome.accounts.map((account, i) => {
          const field = encryptField(account);
          return {
            orderItemId: item.id,
            supplyAttemptId: attempt.id,
            position: i + 1,
            ciphertext: field.ciphertext,
            nonce: field.nonce,
            keyId: field.keyId,
          };
        }),
      });
      await tx.orderEvent.create({
        data: { orderId: order.id, orderItemId: item.id, type: "ITEM_DELIVERED", toStatus: "DELIVERED", actorType: "SYSTEM", note: `Transaksi ${outcome.transactionId}` },
      });
      await tx.notification.create({
        data: {
          userId: order.userId,
          channel: "WHATSAPP",
          template: "ITEM_DELIVERED",
          payload: { orderNo: order.orderNo, title: item.titleSnapshot },
        },
      });
    });
    return;
  }

  if (outcome.kind === "PARTIAL") {
    await prisma.$transaction(async (tx) => {
      await tx.supplyAttempt.update({
        where: { id: attempt.id },
        data: {
          status: "SUCCEEDED",
          supplierTransactionId: outcome.transactionId,
          responseRawEnc: encryptString(JSON.stringify({ accounts: outcome.accounts })),
          supplierError: `Jumlah akun ${outcome.accounts.length} != quantity ${item.quantity}`,
        },
      });
      await tx.orderItem.update({ where: { id: item.id }, data: { status: "NEEDS_REVIEW" } });
      await tx.orderEvent.create({
        data: { orderId: order.id, orderItemId: item.id, type: "ITEM_NEEDS_REVIEW", toStatus: "NEEDS_REVIEW", actorType: "SYSTEM", note: "Jumlah akun tidak sesuai" },
      });
    });
    await prisma.alert.create({
      data: { severity: "WARN", type: "ITEM_NEEDS_REVIEW", message: `Pesanan ${order.orderNo} item ${item.id}: jumlah akun tidak sesuai` },
    });
    return;
  }

  // Hasil gagal: baris percobaan ditutup, item masuk status sesuai tabel 7.4.
  const failed = async (
    itemStatus: "WAITING_SUPPLIER_BALANCE" | "OUT_OF_STOCK" | "RETRY_WAIT" | "RECONCILING" | "NEEDS_REVIEW",
    attemptStatus: "NOT_PROCESSED" | "AMBIGUOUS" | "ABANDONED",
    note: string,
    rawBody?: string,
  ) => {
    await prisma.$transaction([
      prisma.supplyAttempt.update({
        where: { id: attempt.id },
        data: {
          status: attemptStatus,
          supplierError: note,
          ...(rawBody ? { responseRawEnc: encryptString(rawBody) } : {}),
        },
      }),
      prisma.orderItem.update({ where: { id: item.id }, data: { status: itemStatus } }),
      prisma.orderEvent.create({
        data: { orderId: order.id, orderItemId: item.id, type: "ITEM_STATUS", toStatus: itemStatus, actorType: "SYSTEM", note },
      }),
    ]);
  };

  switch (outcome.kind) {
    case "WAITING_BALANCE":
      await failed("WAITING_SUPPLIER_BALANCE", "NOT_PROCESSED", "402 saldo supplier tidak cukup");
      await prisma.alert.create({ data: { severity: "CRITICAL", type: "SUPPLIER_BALANCE_LOW", message: `Saldo supplier tidak cukup untuk pesanan ${order.orderNo}` } });
      break;
    case "OUT_OF_STOCK":
      await failed("OUT_OF_STOCK", "NOT_PROCESSED", "409 stok habis");
      break;
    case "RATE_LIMITED":
      await failed("RETRY_WAIT", "ABANDONED", `429 rate limit, tunggu ${outcome.retryAfterSec ?? "?"}s`);
      break;
    case "RECONCILING":
      await failed("RECONCILING", "AMBIGUOUS", "Timeout/5xx: hasil tidak diketahui, tidak dikirim ulang");
      break;
    case "NEEDS_REVIEW": {
      const body = outcome.body ? JSON.stringify(outcome.body) : "";
      await failed("NEEDS_REVIEW", "NOT_PROCESSED", `HTTP ${outcome.httpStatus ?? "-"}`, body);
      await prisma.alert.create({
        data: { severity: "WARN", type: "ITEM_NEEDS_REVIEW", message: `Pesanan ${order.orderNo}: supplier HTTP ${outcome.httpStatus ?? "-"}. ${body.slice(0, 200)}` },
      });
      break;
    }
    case "AUTH_FAILED":
      await failed("NEEDS_REVIEW", "ABANDONED", "401/403: pemenuhan dihentikan");
      await prisma.alert.create({ data: { severity: "CRITICAL", type: "SUPPLIER_AUTH_FAILED", message: "API key supplier ditolak; pemenuhan dihentikan" } });
      break;
  }

  // Saldo diambil ulang setelah tiap order (D-50).
  await adapter.getBalance().then((balance) =>
    prisma.supplierBalanceSnapshot.create({ data: { balance, source: "POST_ORDER" } }),
  ).catch(() => {});
}
