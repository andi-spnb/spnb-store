import { NextResponse } from "next/server";
import { getSessionUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decryptField } from "@/lib/vault";

// Riwayat akun untuk admin (D-87/D-88): membuka teks akun dari item pesanan
// mana pun, hanya STAFF/OWNER, dan selalu tercatat di audit log. Respons
// jangan pernah di-cache.
export async function POST(request: Request) {
  const user = await getSessionUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "Harus masuk" }, { status: 401 });
  const role = (user as { role?: string }).role;
  if (role !== "STAFF" && role !== "OWNER") return NextResponse.json({ error: "Tidak ditemukan" }, { status: 404 });

  const body = (await request.json().catch(() => null)) as { itemId?: string } | null;
  if (!body?.itemId) return NextResponse.json({ error: "itemId wajib" }, { status: 400 });

  const item = await prisma.orderItem.findUnique({
    where: { id: body.itemId },
    select: {
      titleSnapshot: true,
      order: { select: { orderNo: true } },
      deliveredCredentials: { orderBy: { position: "asc" } },
    },
  });
  if (!item) return NextResponse.json({ error: "Item tidak ditemukan" }, { status: 404 });
  if (item.deliveredCredentials.length === 0) {
    return NextResponse.json({ error: "Belum ada akun terkirim" }, { status: 400 });
  }

  const credentials = item.deliveredCredentials.map((c) => ({
    position: c.position,
    credential: decryptField({ keyId: c.keyId, nonce: c.nonce, ciphertext: c.ciphertext }),
  }));

  await prisma.$transaction([
    prisma.deliveredCredential.updateMany({
      where: { orderItemId: body.itemId },
      data: { revealedCount: { increment: 1 }, lastRevealedAt: new Date() },
    }),
    prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: "CREDENTIAL_REVEALED_ADMIN",
        entityType: "order_item",
        entityId: body.itemId,
        after: { orderNo: item.order.orderNo, count: credentials.length },
      },
    }),
  ]);

  const res = NextResponse.json({
    orderNo: item.order.orderNo,
    title: item.titleSnapshot,
    credentials,
  });
  res.headers.set("cache-control", "no-store");
  return res;
}
