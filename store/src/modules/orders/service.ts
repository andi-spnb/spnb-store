import { Prisma } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { prisma } from "../../lib/prisma";
import { getCartLines } from "../cart/service";
import { availableStock, createHolds, heldQtyInTx, lockVariants, releaseHoldsForOrder } from "../stock/holds";
import { createPaymentAdapter } from "../payment-doku";
import { createSupplierAdapter } from "../supplier-adapter";
import { encryptString } from "../../lib/vault";

// Pembuatan pesanan (FR-PAY-01/02): harga dihitung ulang dari DB, stok dan
// margin divalidasi ulang, saldo supplier tersedia dicek, satu QR per pesanan,
// keranjang dikosongkan. Semua nominal integer rupiah (D-57).

export class OrderError extends Error {
  constructor(
    message: string,
    readonly code: "EMPTY_CART" | "NOT_VERIFIED" | "NOT_PURCHASABLE" | "STOCK" | "BALANCE" | "QR_FAILED" | "CHECKOUT_DISABLED",
  ) {
    super(message);
  }
}

/**
 * Pagar keselamatan: jangan pernah menerima uang sungguhan lalu mengirim
 * kredensial palsu. Di produksi, pembayaran live (DOKU produksi) hanya boleh
 * berjalan bersama supplier live. Untuk uji sengaja, set
 * ALLOW_LIVE_PAYMENT_WITH_MOCK_SUPPLIER=1.
 */
function assertLiveStackIsSafe() {
  if (process.env.NODE_ENV !== "production") return;
  const paymentLive =
    (process.env.PAYMENT_MODE ?? "mock") === "doku" && (process.env.DOKU_BASE_URL ?? "").includes("api.doku.com");
  const supplierMock = (process.env.SUPPLIER_MODE ?? "mock") !== "premiumisme";
  if (!paymentLive || !supplierMock) return;
  if (process.env.ALLOW_LIVE_PAYMENT_WITH_MOCK_SUPPLIER === "1") return;
  throw new OrderError(
    "Pembayaran sedang live tetapi supplier belum live. Checkout ditutup sementara agar pembeli tidak menerima kredensial palsu.",
    "CHECKOUT_DISABLED",
  );
}

function generateOrderNo(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(6);
  let out = "";
  for (const b of bytes) out += alphabet[b % alphabet.length];
  return `SPNB-${out}`;
}

async function getSetting(tx: Prisma.TransactionClient, key: string, fallback: number): Promise<number> {
  const row = await tx.appSetting.findUnique({ where: { key } });
  return row?.value != null ? Number(row.value) : fallback;
}

/** Saldo tersedia (docs/02 bagian 6): snapshot terakhir - modal item belum final. */
export async function availableSupplierBalance(): Promise<number> {
  const latest = await prisma.supplierBalanceSnapshot.findFirst({ orderBy: { observedAt: "desc" } });
  const balance = latest?.balance ?? 0;
  const open = await prisma.orderItem.findMany({
    where: { status: { in: ["QUEUED", "RETRY_WAIT", "SENDING", "WAITING_SUPPLIER_BALANCE", "RECONCILING"] } },
    select: { costSnapshot: true, quantity: true },
  });
  const reserved = open.reduce((n, i) => n + i.costSnapshot * i.quantity, 0);
  return balance - reserved;
}

export async function createOrderFromCart(userId: string, emailVerified: boolean): Promise<{ orderNo: string }> {
  if (!emailVerified) {
    throw new OrderError("Verifikasi email dulu sebelum membeli.", "NOT_VERIFIED");
  }

  const lines = await getCartLines(userId);
  if (!lines.length) throw new OrderError("Keranjang kosong.", "EMPTY_CART");

  // FR-PAY-01/02: checkout ditolak bila modal keranjang melebihi saldo tersedia.
  // Ambil saldo terbaru bila belum ada snapshot (mis. pertama kali jalan).
  if (!(await prisma.supplierBalanceSnapshot.findFirst())) {
    const fresh = await createSupplierAdapter().getBalance();
    await prisma.supplierBalanceSnapshot.create({ data: { balance: fresh, source: "POLL" } });
  }

  if (process.env.NODE_ENV === "production" && (process.env.PAYMENT_MODE ?? "mock") !== "doku") {
    throw new OrderError("Pembayaran belum dikonfigurasi (PAYMENT_MODE=doku wajib di produksi).", "QR_FAILED");
  }

  assertLiveStackIsSafe();

  const adapter = createPaymentAdapter();
  const orderNo = generateOrderNo();
  const now = new Date();

  const created = await prisma.$transaction(async (tx) => {
    const feeRate = await getSetting(tx, "fee_rate", 0.993);
    const envMinutes = Number(process.env.DOKU_QRIS_VALIDITY_MINUTES ?? "");
    const defaultMinutes = Number.isFinite(envMinutes) && envMinutes >= 1 && envMinutes <= 60 ? Math.round(envMinutes) : 15;
    const paymentMinutes = await getSetting(tx, "payment_minutes", defaultMinutes);

    const cart = await tx.cart.findFirst({
      where: { userId, status: "ACTIVE" },
      include: {
        items: {
          include: {
            variant: {
              include: {
                product: true,
                supplierVariation: { include: { supplierProduct: true } },
              },
            },
          },
        },
      },
    });
    if (!cart || !cart.items.length) throw new OrderError("Keranjang kosong.", "EMPTY_CART");

    // Kunci baris varian lebih dulu: dua checkout bersamaan akan berbaris di
    // sini, sehingga pembeli kedua membaca tahanan stok pembeli pertama (D-79).
    await lockVariants(tx, cart.items.map((i) => i.variantId));
    const held = await heldQtyInTx(tx, cart.items.map((i) => i.variantId));

    // Validasi ulang per item (status, margin, stok tersedia).
    for (const item of cart.items) {
      const v = item.variant;
      if (
        v.status !== "PUBLISHED" ||
        v.supplierVariation?.syncStatus === "ORPHANED" ||
        v.priceCheck === "BELOW_MARGIN" ||
        item.quantity > v.maxQtyPerOrder
      ) {
        throw new OrderError(`Varian ${v.displayName} tidak bisa dibeli.`, "NOT_PURCHASABLE");
      }
      if (item.quantity > availableStock(v, held.get(v.id) ?? 0)) {
        throw new OrderError(
          `Stok ${v.displayName} baru saja habis dipesan pembeli lain. Kurangi jumlah atau pilih varian lain.`,
          "STOCK",
        );
      }
    }

    const subtotal = cart.items.reduce((n, i) => n + i.variant.sellPrice * i.quantity, 0);
    const feeEstimate = subtotal - Math.floor((subtotal * Math.round(feeRate * 10_000)) / 10_000);

    const latest = await tx.supplierBalanceSnapshot.findFirst({ orderBy: { observedAt: "desc" } });
    // Hanya item yang benar-benar dipesan ke supplier yang memakai saldo;
    // produk manual maupun stok akun milik pemilik (D-88) tidak memakai saldo.
    const openItems = await tx.orderItem.findMany({
      where: {
        status: { in: ["QUEUED", "RETRY_WAIT", "SENDING", "WAITING_SUPPLIER_BALANCE", "RECONCILING"] },
        variant: { supplierVariationId: { not: null } },
      },
      select: { costSnapshot: true, quantity: true },
    });
    const reserved = openItems.reduce((n, i) => n + i.costSnapshot * i.quantity, 0);
    const supplierCost = cart.items.reduce(
      (n, i) => n + (i.variant.supplierVariation ? i.variant.supplierVariation.cost * i.quantity : 0),
      0,
    );
    if (supplierCost > 0 && (latest?.balance ?? 0) - reserved < supplierCost) {
      throw new OrderError("Saldo supplier tidak mencukupi. Coba lagi nanti.", "BALANCE");
    }

    const order = await tx.order.create({
      data: {
        orderNo,
        userId,
        status: "PENDING_PAYMENT",
        subtotal,
        total: subtotal,
        feeRateBps: Math.round(feeRate * 10_000),
        feeEstimate,
        paymentExpiresAt: new Date(now.getTime() + paymentMinutes * 60_000),
        items: {
          create: cart.items.map((i) => ({
            variantId: i.variantId,
            origin: "PURCHASE",
            titleSnapshot: i.variant.product.title,
            variantSnapshot: `${i.variant.durationLabel} · ${i.variant.displayName}`,
            supplierProductIdSnapshot: i.variant.supplierVariation?.supplierProduct.externalId ?? "",
            supplierVariationNameSnapshot: i.variant.supplierVariation?.nameRaw ?? i.variant.displayName,
            quantity: i.quantity,
            unitPrice: i.variant.sellPrice,
            costSnapshot: i.variant.supplierVariation?.cost ?? i.variant.manualCost ?? 0,
            lineTotal: i.variant.sellPrice * i.quantity,
            status: "AWAITING_PAYMENT",
          })),
        },
      },
    });

    await tx.payment.create({
      data: {
        orderId: order.id,
        provider: "DOKU_QRIS",
        partnerReferenceNo: orderNo,
        amount: subtotal,
        status: "CREATED",
        expiresAt: order.paymentExpiresAt,
      },
    });

    // Tahan stok sampai batas waktu pembayaran; dilepas bila pesanan batal atau
    // kedaluwarsa, dipakai (CONSUMED) begitu pembayaran terverifikasi.
    await createHolds(
      tx,
      order.id,
      cart.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      order.paymentExpiresAt ?? new Date(Date.now() + paymentMinutes * 60_000),
    );

    await tx.orderEvent.create({
      data: { orderId: order.id, type: "ORDER_CREATED", toStatus: "PENDING_PAYMENT", actorType: "CUSTOMER", actorId: userId },
    });

    await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
    await tx.cart.update({ where: { id: cart.id }, data: { status: "CHECKED_OUT" } });

    return order;
  });

  // QR dibuat setelah pesanan tersimpan (pemanggilan jaringan di luar transaksi).
  try {
    const qr = await adapter.generateQr({
      partnerReferenceNo: orderNo,
      amountIdr: created.total,
      validityPeriod: created.paymentExpiresAt ?? new Date(Date.now() + 15 * 60_000),
    });
    await prisma.payment.update({
      where: { partnerReferenceNo: orderNo },
      data: {
        dokuReferenceNo: qr.referenceNo,
        qrContent: qr.qrContent,
        expiresAt: qr.expiresAt,
        status: "PENDING",
      },
    });
  } catch (error) {
    await prisma.payment.update({
      where: { partnerReferenceNo: orderNo },
      data: { status: "FAILED" },
    });
    await prisma.order.update({ where: { id: created.id }, data: { status: "PAYMENT_FAILED" } });
    await releaseHoldsForOrder(created.id);
    await prisma.orderEvent.create({
      data: { orderId: created.id, type: "QR_FAILED", toStatus: "PAYMENT_FAILED", actorType: "SYSTEM", note: String(error) },
    });
    throw new OrderError("Gagal membuat QR pembayaran. Coba lagi.", "QR_FAILED");
  }

  return { orderNo };
}
