import { NextResponse } from "next/server";
import { isMockMode, markMockPaid } from "@/modules/payment-doku/mock";

// Endpoint khusus development (PAYMENT_MODE=mock): menandai QR mock sebagai
// dibayar agar alur verifikasi bisa diuji tanpa simulator QRIS.
// Dua pengaman: hanya di luar produksi dan hanya mode mock. Tanpa ini,
// deployment lupa set PAYMENT_MODE=doku berarti siapa pun bisa melunasi
// pesanan sendiri tanpa bayar.
export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Dinonaktifkan di produksi" }, { status: 403 });
  }
  if (!isMockMode()) return NextResponse.json({ error: "Hanya mode mock" }, { status: 400 });
  const body = (await request.json().catch(() => null)) as { orderNo?: string } | null;
  if (!body?.orderNo) return NextResponse.json({ error: "orderNo wajib" }, { status: 400 });
  markMockPaid(body.orderNo);
  return NextResponse.json({ ok: true });
}
