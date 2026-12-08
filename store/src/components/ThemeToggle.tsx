"use client";

import { useEffect, useState } from "react";

// Tema gelap (langit aurora) dan pagi (terang). Pilihan disimpan di
// localStorage "spnb-theme"; kelas .morning dipasang di <html> sebelum cat
// oleh skrip inline di layout.

export function ThemeToggle() {
  const [morning, setMorning] = useState(false);

  useEffect(() => {
    setMorning(document.documentElement.classList.contains("morning"));
  }, []);

  const toggle = () => {
    const next = !morning;
    setMorning(next);
    document.documentElement.classList.toggle("morning", next);
    try {
      localStorage.setItem("spnb-theme", next ? "morning" : "dark");
    } catch {}
  };

  return (
    <button
      type="button"
      suppressHydrationWarning
      onClick={toggle}
      aria-label={morning ? "Aktifkan tema gelap" : "Aktifkan tema pagi"}
      className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface text-soft hover:text-fg"
    >
      {morning ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]" aria-hidden="true">
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      )}
    </button>
  );
}
