import { NextResponse } from "next/server";
import { getSessionUserFromRequest } from "@/lib/auth";
import { confirmVerificationCode } from "@/lib/verify-code";

export async function POST(request: Request) {
  const user = await getSessionUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "Harus masuk" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { code?: string } | null;
  if (!body?.code) return NextResponse.json({ error: "Kode wajib diisi." }, { status: 400 });

  const result = await confirmVerificationCode(user.id, body.code);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  const res = NextResponse.json({ ok: true });
  res.headers.set("cache-control", "no-store");
  return res;
}
