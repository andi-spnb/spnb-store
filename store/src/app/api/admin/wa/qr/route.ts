import { NextResponse } from "next/server";
import { gatewayFetch, guardAdmin } from "../_gateway";

export async function GET(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const res = await gatewayFetch("/qr");
    if (!res.ok) {
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      const out = NextResponse.json({ qr: null, error: data?.error ?? "QR tidak tersedia" });
      out.headers.set("cache-control", "no-store");
      return out;
    }
    const data = (await res.json()) as { qr?: string };
    const out = NextResponse.json({ qr: data.qr ?? null });
    out.headers.set("cache-control", "no-store");
    return out;
  } catch {
    const out = NextResponse.json({ qr: null, error: "Gateway tidak merespon" });
    out.headers.set("cache-control", "no-store");
    return out;
  }
}
