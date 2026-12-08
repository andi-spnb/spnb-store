import Link from "next/link";

/** Remah roti bersama: target sentuh 28 px, teks panjang dipotong, aria-label jelas. */
export function Breadcrumbs({ items }: { items: { name: string; href?: string }[] }) {
  return (
    <nav aria-label="Remah roti" className="flex flex-wrap items-center gap-x-1 text-[12.5px] text-muted">
      {items.map((item, i) => (
        <span key={`${item.name}-${i}`} className="flex min-w-0 items-center gap-1">
          {i > 0 ? (
            <span aria-hidden="true" className="text-faint">
              /
            </span>
          ) : null}
          {item.href ? (
            <Link href={item.href} className="inline-flex min-h-[28px] items-center hover:text-fg">
              {item.name}
            </Link>
          ) : (
            <span className="inline-flex min-h-[28px] max-w-[62vw] items-center truncate text-fg" aria-current="page">
              {item.name}
            </span>
          )}
        </span>
      ))}
    </nav>
  );
}
