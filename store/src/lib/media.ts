import { mkdir, unlink, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import path from "node:path";

// Penyimpanan media pada volume VPS (D-61). File disimpan di luar `public`
// dan dilayani lewat `/api/media/...` agar berfungsi sama di dev dan produksi,
// dengan nama acak sehingga URL boleh di-cache jangka panjang.

export const MEDIA_ROOT = path.join(process.cwd(), "media");
export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

export type DetectedImage = { mime: "image/jpeg" | "image/png" | "image/webp"; ext: "jpg" | "png" | "webp" };

export function detectImage(buf: Buffer): DetectedImage | null {
  if (buf.length < 12) return null;
  if (buf.subarray(0, 3).toString("hex") === "ffd8ff") return { mime: "image/jpeg", ext: "jpg" };
  if (buf.subarray(0, 4).toString("hex") === "89504e47") return { mime: "image/png", ext: "png" };
  if (buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP") {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

/** Simpan gambar produk; kembalikan path relatif untuk tabel product_media. */
export async function saveProductImage(productId: string, buf: Buffer, detected: DetectedImage): Promise<{ filePath: string; size: number }> {
  const dir = path.join(MEDIA_ROOT, "products");
  await mkdir(dir, { recursive: true });
  const fileName = `${productId}-${randomBytes(6).toString("hex")}.${detected.ext}`;
  // Selalu pakai pemisah maju agar path yang tersimpan valid sebagai URL.
  const filePath = `products/${fileName}`;
  await writeFile(path.join(MEDIA_ROOT, filePath), buf);
  return { filePath, size: buf.length };
}

export async function deleteMediaFile(filePath: string): Promise<void> {
  const full = path.resolve(MEDIA_ROOT, filePath);
  if (!full.startsWith(MEDIA_ROOT + path.sep)) return; // cegah path traversal
  await unlink(full).catch(() => {});
}

/** Tampilan aman: hanya file di dalam media root yang boleh dilayani. */
export function resolveMediaPath(segments: string[]): string | null {
  const full = path.resolve(MEDIA_ROOT, ...segments);
  if (!full.startsWith(MEDIA_ROOT + path.sep)) return null;
  return full;
}

export function mediaContentType(filePath: string): string {
  if (filePath.endsWith(".png")) return "image/png";
  if (filePath.endsWith(".webp")) return "image/webp";
  return "image/jpeg";
}
