"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { StoreBanner } from "@/lib/banners";

const AUTOPLAY_MS = 7000;

/**
 * Carousel banner beranda. Menggunakan scroll-snap agar geser di ponsel
 * berjalan native; panah dan titik navigasi memakai scrollTo. Autoplay berhenti
 * saat kursor/fokus masuk, setelah interaksi, dan dimatikan pada
 * `prefers-reduced-motion`.
 */
// Slide pertama memakai h1 agar halaman punya satu judul utama yang deskriptif;
// slide berikutnya h2 supaya hierarki dokumen tetap urut.
function HeroHeading({ isFirst, className, children }: { isFirst: boolean; className: string; children: ReactNode }) {
  const Tag = isFirst ? "h1" : "h2";
  return <Tag className={className}>{children}</Tag>;
}

export function HeroBanner({ banners }: { banners: StoreBanner[] }) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [index, setIndex] = useState(0);
  const [autoplay, setAutoplay] = useState(false);
  const interacted = useRef(false);

  const goTo = useCallback((i: number) => {
    const track = trackRef.current;
    if (!track) return;
    const total = banners.length;
    const target = ((i % total) + total) % total;
    track.scrollTo({ left: target * track.clientWidth, behavior: "smooth" });
    setIndex(target);
  }, [banners.length]);

  // Sinkronkan indeks dengan posisi geser (swipe di ponsel).
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const onScroll = () => {
      if (track.clientWidth === 0) return;
      const next = Math.round(track.scrollLeft / track.clientWidth);
      setIndex(Math.max(0, Math.min(banners.length - 1, next)));
    };
    track.addEventListener("scroll", onScroll, { passive: true });
    return () => track.removeEventListener("scroll", onScroll);
  }, [banners.length]);

  // Autoplay hanya bila lebih dari satu banner dan pengguna tidak minta gerak minimal.
  useEffect(() => {
    if (banners.length < 2) return;
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setAutoplay(true);
  }, [banners.length]);

  useEffect(() => {
    if (!autoplay) return;
    const timer = setInterval(() => {
      if (interacted.current) return;
      const track = trackRef.current;
      if (!track) return;
      if (document.hidden) return;
      const next = (Math.round(track.scrollLeft / Math.max(1, track.clientWidth)) + 1) % banners.length;
      goTo(next);
    }, AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [autoplay, banners.length, goTo]);

  if (banners.length === 0) return null;

  const stop = () => {
    interacted.current = true;
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Promo SPNB STORE"
      className="relative"
      onPointerEnter={stop}
      onFocusCapture={stop}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          stop();
          goTo(index + (e.key === "ArrowRight" ? 1 : -1));
        }
      }}
    >
      <div
        ref={trackRef}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-[28px]"
      >
        {banners.map((b, i) => (
          <article
            key={b.id}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} dari ${banners.length}`}
            className="relative w-full shrink-0 snap-center overflow-hidden rounded-[28px]"
          >
            <BannerArt imageUrl={b.imageUrl} />
            <div className="relative flex min-h-[210px] flex-col justify-end gap-2.5 p-5 sm:min-h-[300px] sm:gap-3 sm:p-8 md:min-h-[360px] md:p-10">
              {b.badge ? (
                <span className="w-fit rounded-full border border-white/25 bg-black/25 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-white backdrop-blur-sm">
                  {b.badge}
                </span>
              ) : null}
              <HeroHeading isFirst={i === 0} className="max-w-[620px] text-[22px] font-bold leading-[1.15] tracking-tight text-white sm:text-[32px] md:text-[42px]">
                {b.title}
              </HeroHeading>
              {b.subtitle ? (
                <p className="max-w-[560px] text-[12.5px] leading-relaxed text-white/85 sm:text-[14.5px]">
                  {b.subtitle}
                </p>
              ) : null}
              {b.ctaLabel && b.ctaHref ? (
                <div className="pt-1">
                  <Link
                    href={b.ctaHref}
                    className="inline-flex h-11 items-center rounded-full bg-white px-6 text-[13.5px] font-bold text-[#0a2540] transition hover:bg-white/90"
                  >
                    {b.ctaLabel}
                  </Link>
                </div>
              ) : null}
            </div>
          </article>
        ))}
      </div>

      {banners.length > 1 ? (
        <div className="absolute bottom-2 right-2 flex items-center md:bottom-4 md:right-5">
          {banners.map((b, i) => (
            <button suppressHydrationWarning
              key={b.id}
              type="button"
              onClick={() => {
                stop();
                goTo(i);
              }}
              aria-label={`Tampilkan banner ${i + 1}`}
              aria-current={i === index ? "true" : undefined}
              className="group grid h-6 w-6 place-items-center"
            >
              <span
                aria-hidden="true"
                className={`h-2 rounded-full transition-all ${
                  i === index ? "w-6 bg-white" : "w-2 bg-white/45 group-hover:w-3 group-hover:bg-white/80"
                }`}
              />
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}

/** Latar banner: foto bila ada, jika tidak gradasi brand + ornamen langit. */
function BannerArt({ imageUrl }: { imageUrl: string | null }) {
  if (imageUrl) {
    return (
      <div className="absolute inset-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imageUrl} alt="" aria-hidden="true" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#04121b]/92 from-10% via-[#04121b]/62 via-55% to-[#04121b]/15" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#04121b]/85 via-transparent to-[#04121b]/30" />
      </div>
    );
  }
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0"
      style={{
        background:
          "radial-gradient(120% 90% at 85% 10%, rgba(147,211,247,0.55) 0%, rgba(147,211,247,0) 55%), radial-gradient(80% 70% at 15% 95%, rgba(0,182,221,0.35) 0%, rgba(0,182,221,0) 60%), linear-gradient(130deg, #062b3d 0%, #0a4f68 48%, #0b6f92 100%)",
      }}
    />
  );
}
