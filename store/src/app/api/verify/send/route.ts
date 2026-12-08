import { NextResponse } from "next/server";
import { getSessionUserFromRequest } from "@/lib/auth";
import { requestVerificationCode, type Channel } from "@/lib/verify-code";

// Kirim kode verifikasi (D-90) ke email atau WhatsApp pengguna yang sedang
// masuk. Batas laju ditangani di lib (jeda 60 detik, 5 per 15 menit).
export async function POST(request: Request) {
  const user = await getSessionUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "Harus masuk" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { channel?: string } | null;
  const channel = body?.channel === "WHATSAPP" ? "WHATSAPP" : body?.channel === "EMAIL" ? "EMAIL" : null;
  if (!channel) return NextResponse.json({ error: "Pilih kanal pengiriman." }, { status: 400 });

  const result = await requestVerificationCode(user.id, channel);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  const res = NextResponse.json({ ok: true, target: result.target, devCode: result.code });
  res.headers.set("cache-control", "no-store");
  return res;
}
