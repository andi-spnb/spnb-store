import { NextResponse } from "next/server";
import { gatewayFetch, guardAdmin } from "../_gateway";

export async function POST(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  const body = (await request.json().catch(() => null)) as { target?: string; message?: string } | null;
  const target = body?.target?.trim() ?? "";
  const message = body?.message?.trim() ?? "";
  if (!/^\+\d{8,15}$/.test(target)) {
    return NextResponse.json({ error: "Nomor harus format E.164, contoh +6281234567890" }, { status: 400 });
  }
  if (!message || message.length > 500) {
    return NextResponse.json({ error: "Pesan wajib diisi, maksimum 500 karakter" }, { status: 400 });
  }
  try {
    const res = await gatewayFetch("/send", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ target, message }),
    });
    const data = (await res.json().catch(() => null)) as { error?: string; id?: string } | null;
    if (!res.ok) {
      return NextResponse.json({ error: data?.error ?? `Gateway HTTP ${res.status}` }, { status: res.status });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Gateway tidak merespon" }, { status: 502 });
  }
}
