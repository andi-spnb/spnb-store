import { NextResponse } from "next/server";
import { getSessionUserFromRequest } from "@/lib/auth";
import { addToCart, CartError, clearCart, getCartLines } from "@/modules/cart/service";

export async function GET(request: Request) {
  const user = await getSessionUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "Harus masuk" }, { status: 401 });
  const lines = await getCartLines(user.id);
  return NextResponse.json({ lines, subtotal: lines.reduce((n, l) => n + l.price * l.qty, 0) });
}

export async function POST(request: Request) {
  const user = await getSessionUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "Harus masuk" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { key?: string; qty?: number } | null;
  if (!body?.key || !Number.isInteger(body.qty)) {
    return NextResponse.json({ error: "key dan qty wajib" }, { status: 400 });
  }
  try {
    await addToCart(user.id, body.key, body.qty!);
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    if (error instanceof CartError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 400 });
    }
    throw error;
  }
}

export async function DELETE(request: Request) {
  const user = await getSessionUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "Harus masuk" }, { status: 401 });
  await clearCart(user.id);
  return NextResponse.json({ ok: true });
}
