import { NextResponse } from "next/server";
import { getSessionUserFromRequest } from "@/lib/auth";
import { CartError, removeItem, updateItemQty } from "@/modules/cart/service";

export async function PATCH(request: Request, { params }: { params: Promise<{ itemId: string }> }) {
  const user = await getSessionUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "Harus masuk" }, { status: 401 });
  const { itemId } = await params;
  const body = (await request.json().catch(() => null)) as { qty?: number } | null;
  if (!body || !Number.isInteger(body.qty)) {
    return NextResponse.json({ error: "qty wajib angka" }, { status: 400 });
  }
  try {
    await updateItemQty(user.id, itemId, body.qty!);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof CartError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 400 });
    }
    throw error;
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ itemId: string }> }) {
  const user = await getSessionUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "Harus masuk" }, { status: 401 });
  const { itemId } = await params;
  try {
    await removeItem(user.id, itemId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof CartError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 404 });
    }
    throw error;
  }
}
