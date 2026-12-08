import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PaymentPanel, type PaymentView } from "@/components/PaymentPanel";

export const metadata: Metadata = { title: "Halaman bayar", robots: { index: false, follow: false } };

export default async function PesanPage({ params }: { params: Promise<{ orderNo: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/masuk");
  const { orderNo } = await params;

  const order = await prisma.order.findUnique({
    where: { orderNo },
    include: { payments: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  if (!order || order.userId !== session.user.id) redirect("/pesanan");

  const payment = order.payments[0];
  const initial: PaymentView = {
    orderNo: order.orderNo,
    status: order.status,
    paymentStatus: payment?.status ?? null,
    total: order.total,
    qrContent: payment?.qrContent ?? null,
    expiresAt: (payment?.expiresAt ?? order.paymentExpiresAt)?.toISOString() ?? null,
  };

  return <PaymentPanel initial={initial} mockMode={(process.env.PAYMENT_MODE ?? "mock") !== "doku"} />;
}
