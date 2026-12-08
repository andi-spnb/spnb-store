import { NextResponse } from "next/server";
import { getSessionUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createPaymentAdapter } from "@/modules/payment-doku";
import { releaseHoldsForOrder } from "@/modules/stock/holds";

// Pembatalan oleh pelanggan (D-43): hanya pesanan milik sendiri yang masih
// menunggu pembayaran. QR dibatalkan (Cancel QRIS) supaya tidak bisa dibayar,
// status pembayaran EXPIRED, pesanan CANCELLED.
export async function POST(request: Request, { params }: { params: Promise<{ orderNo: string }> }) {
  const user = await getSessionUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "Harus masuk" }, { status: 401 });
  const { orderNo } = await params;

  const order = await prisma.order.findUnique({
    where: { orderNo },
    include: { payments: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  if (!order || order.userId !== user.id) {
    return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });
  }
  if (order.status !== "PENDING_PAYMENT") {
    return NextResponse.json({ error: "Pesanan ini tidak bisa dibatalkan" }, { status: 400 });
  }
  const payment = order.payments[0];
  if (payment && payment.dokuReferenceNo) {
    const adapter = createPaymentAdapter();
    await adapter.cancelQr(payment.partnerReferenceNo, payment.dokuReferenceNo).catch(() => {});
  }

  await prisma.$transaction([
    prisma.payment.updateMany({
      where: { orderId: order.id, status: { in: ["CREATED", "PENDING"] } },
      data: { status: "CANCELLED" },
    }),
    prisma.order.update({ where: { id: order.id }, data: { status: "CANCELLED" } }),
    prisma.orderEvent.create({
      data: { orderId: order.id, type: "ORDER_CANCELLED", toStatus: "CANCELLED", actorType: "CUSTOMER", actorId: user.id },
    }),
  ]);

  // Stok kembali tersedia untuk pembeli lain (D-79).
  await releaseHoldsForOrder(order.id);

  return NextResponse.json({ ok: true });
}
