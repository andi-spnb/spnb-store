import { Badge } from "./ProductCard";

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; tone: "ok" | "warn" | "danger" | "info" | "mute" }> = {
    PENDING_PAYMENT: { label: "Menunggu pembayaran", tone: "warn" },
    PAID: { label: "Pembayaran diterima", tone: "info" },
    PROCESSING: { label: "Sedang diproses", tone: "info" },
    COMPLETED: { label: "Selesai", tone: "ok" },
    PARTIALLY_COMPLETED: { label: "Sebagian selesai", tone: "warn" },
    PAYMENT_EXPIRED: { label: "Kedaluwarsa", tone: "mute" },
    PAYMENT_FAILED: { label: "Pembayaran gagal", tone: "danger" },
    CANCELLED: { label: "Dibatalkan", tone: "mute" },
    REFUND_PENDING: { label: "Refund diproses", tone: "warn" },
    REFUNDED: { label: "Direfund", tone: "mute" },
    DELIVERED: { label: "Terkirim", tone: "ok" },
    QUEUED: { label: "Dalam antrean", tone: "info" },
    NEEDS_REVIEW: { label: "Perlu pemeriksaan", tone: "warn" },
    OUT_OF_STOCK: { label: "Stok habis", tone: "danger" },
    MANUAL_PENDING: { label: "Diproses manual", tone: "warn" },
  };
  const s = map[status] ?? { label: status, tone: "mute" as const };
  return <Badge label={s.label} tone={s.tone === "mute" ? "info" : s.tone} />;
}
