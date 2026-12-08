import { NextResponse } from "next/server";
import { getSessionUserFromRequest } from "@/lib/auth";
import { getCartLines, mergeLocalCart } from "@/modules/cart/service";

export async function POST(request: Request) {
  const user = await getSessionUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "Harus masuk" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { items?: { key?: string; qty?: number }[] } | null;
  const items = (body?.items ?? []).filter((i) => i.key && Number.isInteger(i.qty));
  await mergeLocalCart(user.id, items as { key: string; qty: number }[]);
  const lines = await getCartLines(user.id);
  return NextResponse.json({ lines, subtotal: lines.reduce((n, l) => n + l.price * l.qty, 0) });
}
