import Link from "next/link";

const base = "shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-[12.5px] font-semibold transition-colors";
const idle = "border border-line bg-surface text-soft hover:text-fg";

export function CategoryChips({
  categories,
  active,
  hrefFor,
  allHref = "/katalog",
  showCount = false,
}: {
  categories: { name: string; count: number }[];
  active?: string;
  hrefFor?: (name: string) => string;
  allHref?: string;
  showCount?: boolean;
}) {
  const href = (name: string) => (hrefFor ? hrefFor(name) : `/katalog?kategori=${encodeURIComponent(name)}`);
  return (
    <div className="no-scrollbar -mx-5 flex snap-x gap-2 overflow-x-auto px-5 pb-1 overscroll-contain max-md:[mask-image:linear-gradient(to_right,black_88%,transparent)] md:mx-0 md:flex-wrap md:px-0">
      <Link href={allHref} className={`${base} snap-start ${active === "" ? "bg-btn text-btn-fg" : idle}`}>
        Semua
      </Link>
      {categories
        .map((c) => (
          <Link key={c.name} href={href(c.name)} className={`${base} snap-start ${active === c.name ? "bg-btn text-btn-fg" : idle}`}>
            {c.name}
            {showCount ? (
              <span className={`ml-1.5 font-mono text-[11px] ${active === c.name ? "text-ink/50" : "text-faint"}`}>
                {c.count}
              </span>
            ) : null}
          </Link>
        ))}
    </div>
  );
}
