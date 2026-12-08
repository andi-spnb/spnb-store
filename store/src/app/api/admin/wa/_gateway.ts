import { NextResponse } from "next/server";
import { getSessionUserFromRequest } from "@/lib/auth";

// Jembatan panel admin ke gateway WhatsApp (internal only). Token gateway
// tidak pernah keluar dari server. Hanya STAFF/OWNER.

export function gatewayUrl(path: string): string {
  const base = process.env.WA_BASE_URL ?? "http://127.0.0.1:8900/send";
  const origin = new URL(base).origin;
  return `${origin}${path}`;
}

export function gatewayToken(): string {
  return process.env.WA_API_TOKEN ?? "";
}

export async function guardAdmin(request: Request): Promise<NextResponse | null> {
  const user = await getSessionUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "Harus masuk" }, { status: 401 });
  const role = (user as { role?: string }).role;
  if (role !== "STAFF" && role !== "OWNER") return NextResponse.json({ error: "Tidak ditemukan" }, { status: 404 });
  return null;
}

export async function gatewayFetch(path: string, init?: RequestInit): Promise<Response> {
  return fetch(gatewayUrl(path), {
    ...init,
    headers: { authorization: `Bearer ${gatewayToken()}`, ...(init?.headers ?? {}) },
    signal: AbortSignal.timeout(8000),
  });
}
