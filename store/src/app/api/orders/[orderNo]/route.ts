import { NextResponse } from "next/server";
import { getSessionUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { queryAndMaybeMarkPaid } from "@/modules/orders/payment";

export async function GET(request: Request, { params }: { params: Promise<{ orderNo: string }> }) {
  const user = await getSessionUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "Harus masuk" }, { status: 401 });
  const { orderNo } = await params;

  const order = await prisma.order.findUnique({
    where: { orderNo },
    include: {
      items: { include: { deliveredCredentials: { orderBy: { position: "asc" } } } },
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });
  if (!order || order.userId !== user.id) {
    return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });
  }

  // Query QRIS (verify) hanya saat masih menunggu pembayaran.
  if (order.status === "PENDING_PAYMENT") {
    await queryAndMaybeMarkPaid(orderNo).catch(() => {});
  }

  const fresh = await prisma.order.findUniqueOrThrow({
    where: { orderNo },
    include: {
      items: { include: { deliveredCredentials: { orderBy: { position: "asc" } } } },
      payments: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  // Status pembayaran tidak boleh di-cache proxy/browser mana pun (FR-ORD-03).
  const res = NextResponse.json({
    orderNo: fresh.orderNo,
    status: fresh.status,
    total: fresh.total,
    createdAt: fresh.createdAt,
    expiresAt: fresh.paymentExpiresAt,
    payment: fresh.payments[0]
      ? { status: fresh.payments[0].status, qrContent: fresh.payments[0].qrContent, expiresAt: fresh.payments[0].expiresAt }
      : null,
    items: fresh.items.map((i) => ({
      id: i.id,
      title: i.titleSnapshot,
      variant: i.variantSnapshot,
      qty: i.quantity,
      unitPrice: i.unitPrice,
      status: i.status,
      credentialCount: i.deliveredCredentials.length,
    })),
  });
  res.headers.set("cache-control", "no-store");
  return res;
}
