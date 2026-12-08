import { NextResponse } from "next/server";
import { getSessionUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request, { params }: { params: Promise<{ orderNo: string }> }) {
  const user = await getSessionUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "Harus masuk" }, { status: 401 });
  const { orderNo } = await params;
  const body = (await request.json().catch(() => null)) as { reason?: string; itemId?: string } | null;
  const reason = body?.reason?.trim();
  if (!reason || reason.length < 10) {
    return NextResponse.json({ error: "Jelaskan masalahnya minimal 10 karakter." }, { status: 400 });
  }

  const order = await prisma.order.findUnique({
    where: { orderNo },
    include: { items: { where: { status: "DELIVERED" } } },
  });
  if (!order || order.userId !== user.id) {
    return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });
  }
  const item = body?.itemId ? order.items.find((i) => i.id === body.itemId) : order.items[0];
  if (!item) {
    return NextResponse.json({ error: "Klaim hanya untuk item yang sudah terkirim." }, { status: 400 });
  }

  const claim = await prisma.warrantyClaim.create({
    data: { orderItemId: item.id, userId: user.id, reason, status: "OPEN" },
  });
  return NextResponse.json({ ok: true, claimId: claim.id }, { status: 201 });
}
