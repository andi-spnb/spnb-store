import { NextResponse } from "next/server";
import { getPublishedVariantLookup } from "@/lib/catalog";

// Peta varian terbit untuk menampilkan keranjang tamu (sebelum login).
// Server memvalidasi ulang saat item masuk keranjang/pesanan.
export async function GET() {
  const variants = await getPublishedVariantLookup();
  return NextResponse.json(
    { variants },
    { headers: { "cache-control": "public, max-age=60, stale-while-revalidate=300" } },
  );
}
