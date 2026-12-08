import { NextResponse } from "next/server";
import { getSessionUserFromRequest } from "@/lib/auth";
import { createOrderFromCart, OrderError } from "@/modules/orders/service";

// Batas laju checkout (FR-PAY): 10 permintaan per menit per pengguna.
// Penyimpanan in-memory cukup untuk satu proses web; di produksi multi-proses
// pindah ke antrean/database bersama.

const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 10;
const hits = new Map<string, number[]>();

function rateLimited(userId: string): boolean {
  const now = Date.now();
  const list = (hits.get(userId) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= MAX_PER_WINDOW) {
    hits.set(userId, list);
    return true;
  }
  list.push(now);
  hits.set(userId, list);
  return false;
}

export async function POST(request: Request) {
  const user = await getSessionUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "Harus masuk" }, { status: 401 });
  if (rateLimited(user.id)) {
    return NextResponse.json({ error: "Terlalu banyak percobaan. Tunggu sebentar." }, { status: 429 });
  }
  try {
    const { orderNo } = await createOrderFromCart(user.id, user.emailVerified);
    return NextResponse.json({ orderNo }, { status: 201 });
  } catch (error) {
    if (error instanceof OrderError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: 400 });
    }
    throw error;
  }
}
