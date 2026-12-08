import Link from "next/link";
import type { StoreProduct } from "@/lib/catalog";
import { badgeFor } from "@/lib/badges";
import { rupiah } from "@/lib/format";

const TONES: Record<string, string> = {
  ok: "bg-tone-ok-bg text-ok",
  warn: "bg-tone-warn-bg text-warn",
  danger: "bg-tone-danger-bg text-danger",
  info: "bg-tone-info-bg text-haze",
};

export function Badge({ label, tone }: { label: string; tone: keyof typeof TONES }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-semibold ${TONES[tone]}`}>
      <span className="h-1 w-1 rounded-full bg-current" />
      {label}
    </span>
  );
}

const ANGLES = [135, 60, 155, 20, 250, 300, 90, 190];

export function ProductCard({ p }: { p: StoreProduct }) {
  const badge = badgeFor(p.stock);
  const angle = ANGLES[p.title.length % ANGLES.length];
  const habis = badge.tone === "danger";
  return (
    <Link
      href={`/p/${p.slug}`}
      className={`group block overflow-hidden rounded-3xl glass transition hover:border-line-strong ${habis ? "opacity-60" : ""}`}
    >
      <div
        className="relative grid h-40 place-items-center overflow-hidden"
        style={
          p.imageUrl
            ? undefined
            : {
                background: `radial-gradient(90% 70% at 28% 18%, #ffffff40 0%, transparent 70%), linear-gradient(${angle}deg, #00b6dd, #0071bc)`,
              }
        }
      >
        {p.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.imageUrl} alt={p.title} className="h-40 w-full object-cover transition duration-300 group-hover:scale-[1.03]" loading="lazy" />
        ) : (
          <span className="text-6xl font-bold tracking-tight text-fg">{p.title.charAt(0)}</span>
        )}
        <span className="absolute right-3 top-3">
          <Badge {...badge} />
        </span>
      </div>
      <div className="space-y-1 p-4">
        <p className="text-[15px] font-bold leading-tight [overflow-wrap:anywhere] sm:text-[16px]">{p.title}</p>
        <p className="text-[12px] leading-snug text-muted">
          {p.variants[0]?.duration}
          {p.variants.length > 1 ? ` · ${p.variants.length} varian` : ""}
        </p>
        <p className="whitespace-nowrap pt-1 text-[13.5px] font-bold">
          {p.minPrice != null ? (
            <>
              <span className="max-[389px]:hidden">Mulai </span>
              {rupiah(p.minPrice)}
            </>
          ) : (
            "—"
          )}
        </p>
      </div>
    </Link>
  );
}
