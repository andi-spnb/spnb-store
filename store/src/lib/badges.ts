export function badgeFor(stock: number): { label: string; tone: "ok" | "warn" | "danger" } {
  if (stock <= 0) return { label: "Habis", tone: "danger" };
  if (stock < 20) return { label: "Terbatas", tone: "warn" };
  return { label: "Tersedia", tone: "ok" };
}
