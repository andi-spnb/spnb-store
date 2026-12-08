import { NextResponse } from "next/server";
import { gatewayFetch, guardAdmin } from "../_gateway";

export async function GET(request: Request) {
  const denied = await guardAdmin(request);
  if (denied) return denied;
  try {
    const res = await gatewayFetch("/status");
    const data = (await res.json()) as { state?: string };
    const out = NextResponse.json({ state: data.state ?? "unknown", configured: true });
    out.headers.set("cache-control", "no-store");
    return out;
  } catch {
    const out = NextResponse.json({ state: "unreachable", configured: Boolean(process.env.WA_BASE_URL) });
    out.headers.set("cache-control", "no-store");
    return out;
  }
}
