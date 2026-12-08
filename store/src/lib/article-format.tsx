import Link from "next/link";
import type { ReactNode } from "react";

// Perender konten artikel tanpa HTML mentah (aman dari injeksi).
// Penanda yang didukung:
//   ## Judul bagian        -> h2
//   ### Subjudul           -> h3
//   - butir                -> daftar butir
//   1. butir               -> daftar bernomor
//   > kutipan              -> blockquote
//   **tebal**              -> strong
//   [teks](/tautan)        -> tautan internal atau https
// Baris kosong memisahkan blok.

const INLINE = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g;

function safeHref(href: string): string | null {
  if (/^\/(?!\/)/.test(href)) return href;
  if (/^https:\/\/[^\s"'<>]+$/.test(href)) return href;
  return null;
}

function inline(text: string, keyPrefix: string): ReactNode[] {
  const parts = text.split(INLINE).filter((p) => p !== "");
  return parts.map((part, i) => {
    const key = `${keyPrefix}-${i}`;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={key} className="font-semibold text-fg">{part.slice(2, -2)}</strong>;
    }
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
    if (link) {
      const href = safeHref(link[2]);
      if (!href) return <span key={key}>{link[1]}</span>;
      if (href.startsWith("/")) {
        return (
          <Link key={key} href={href} className="font-semibold text-haze underline underline-offset-2 hover:text-fg">
            {link[1]}
          </Link>
        );
      }
      return (
        <a key={key} href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-haze underline underline-offset-2 hover:text-fg">
          {link[1]}
        </a>
      );
    }
    return <span key={key}>{part}</span>;
  });
}

type Block =
  | { kind: "h2" | "h3" | "p" | "quote"; text: string }
  | { kind: "ul" | "ol"; items: string[] };

function parse(content: string): Block[] {
  const blocks: Block[] = [];
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  let paragraph: string[] = [];
  let list: { kind: "ul" | "ol"; items: string[] } | null = null;

  const flushParagraph = () => {
    if (paragraph.length) {
      blocks.push({ kind: "p", text: paragraph.join(" ") });
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list) {
      blocks.push(list);
      list = null;
    }
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }
    if (line.startsWith("### ")) {
      flushParagraph();
      flushList();
      blocks.push({ kind: "h3", text: line.slice(4) });
      continue;
    }
    if (line.startsWith("## ")) {
      flushParagraph();
      flushList();
      blocks.push({ kind: "h2", text: line.slice(3) });
      continue;
    }
    if (line.startsWith("> ")) {
      flushParagraph();
      flushList();
      blocks.push({ kind: "quote", text: line.slice(2) });
      continue;
    }
    const bullet = /^[-*]\s+(.*)$/.exec(line);
    if (bullet) {
      flushParagraph();
      if (!list || list.kind !== "ul") {
        flushList();
        list = { kind: "ul", items: [] };
      }
      list.items.push(bullet[1]);
      continue;
    }
    const numbered = /^\d+[.)]\s+(.*)$/.exec(line);
    if (numbered) {
      flushParagraph();
      if (!list || list.kind !== "ol") {
        flushList();
        list = { kind: "ol", items: [] };
      }
      list.items.push(numbered[1]);
      continue;
    }
    flushList();
    paragraph.push(line);
  }
  flushParagraph();
  flushList();
  return blocks;
}

export function ArticleBody({ content }: { content: string }) {
  const blocks = parse(content);
  return (
    <div className="space-y-4">
      {blocks.map((block, i) => {
        const key = `b-${i}`;
        switch (block.kind) {
          case "h2":
            return (
              <h2 key={key} className="mt-8 text-[21px] font-bold leading-snug tracking-tight first:mt-0 md:text-[23px]">
                {inline(block.text, key)}
              </h2>
            );
          case "h3":
            return (
              <h3 key={key} className="mt-6 text-[17px] font-bold leading-snug first:mt-0">
                {inline(block.text, key)}
              </h3>
            );
          case "quote":
            return (
              <blockquote key={key} className="border-l-2 border-haze pl-4 text-[14.5px] italic leading-relaxed text-soft">
                {inline(block.text, key)}
              </blockquote>
            );
          case "p":
            return (
              <p key={key} className="text-[14.5px] leading-[1.75] text-soft">
                {inline(block.text, key)}
              </p>
            );
          case "ul":
            return (
              <ul key={key} className="space-y-2">
                {block.items.map((item, j) => (
                  <li key={`${key}-${j}`} className="flex gap-2.5 text-[14.5px] leading-[1.7] text-soft">
                    <span aria-hidden="true" className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-haze" />
                    <span>{inline(item, `${key}-${j}`)}</span>
                  </li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={key} className="space-y-2">
                {block.items.map((item, j) => (
                  <li key={`${key}-${j}`} className="flex gap-2.5 text-[14.5px] leading-[1.7] text-soft">
                    <span className="w-5 shrink-0 font-semibold tabular-nums text-haze">{j + 1}.</span>
                    <span>{inline(item, `${key}-${j}`)}</span>
                  </li>
                ))}
              </ol>
            );
          default:
            return null;
        }
      })}
    </div>
  );
}

/** Ringkasan teks untuk metadata dan kartu (tanpa penanda). */
export function plainText(content: string, max = 160): string {
  const clean = content
    .replace(/^#{2,3}\s+/gm, "")
    .replace(/^[-*]\s+/gm, "")
    .replace(/^\d+[.)]\s+/gm, "")
    .replace(/^>\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\[([^\]]+)\]\([^)\s]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}
