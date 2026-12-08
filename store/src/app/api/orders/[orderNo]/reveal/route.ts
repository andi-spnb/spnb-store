import { NextResponse } from "next/server";
import { getSessionUserFromRequest } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decryptField } from "@/lib/vault";

// Pembukaan kredensial: hanya pemilik pesanan, selalu dicatat di audit log
// (FR-ORD-04, D-70). Respons jangan pernah di-cache.
export async function POST(request: Request, { params }: { params: Promise<{ orderNo: string }> }) {
  const user = await getSessionUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "Harus masuk" }, { status: 401 });
  const { orderNo } = await params;

  const order = await prisma.order.findUnique({
    where: { orderNo },
    include: { items: { include: { deliveredCredentials: { orderBy: { position: "asc" } } } } },
  });
  if (!order || order.userId !== user.id) {
    return NextResponse.json({ error: "Pesanan tidak ditemukan" }, { status: 404 });
  }

  const credentials = order.items.flatMap((i) =>
    i.deliveredCredentials.map((c) => {
      const plain = decryptField({ keyId: c.keyId, nonce: c.nonce, ciphertext: c.ciphertext });
      return { itemId: i.id, position: c.position, credential: plain };
    }),
  );

  await prisma.$transaction([
    prisma.deliveredCredential.updateMany({
      where: { orderItemId: { in: order.items.map((i) => i.id) } },
      data: { revealedCount: { increment: 1 }, lastRevealedAt: new Date() },
    }),
    prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: "CREDENTIAL_REVEALED",
        entityType: "order",
        entityId: order.orderNo,
        after: { orderNo: order.orderNo, count: credentials.length },
      },
    }),
  ]);

  const res = NextResponse.json({ credentials });
  res.headers.set("cache-control", "no-store");
  return res;
}
