"use client";

import Link from "next/link";
import type { RefObject } from "react";

/**
 * Centang persetujuan Syarat & Ketentuan.
 * Tautan berada di dalam label; menurut spesifikasi HTML, mengetuk elemen
 * interaktif di dalam label tidak mengubah centang, jadi tautan tetap
 * bernavigasi tanpa ikut mencentang kotak.
 */
export function ConsentCheckbox({
  id,
  checked,
  onChange,
  error,
  inputRef,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
  inputRef?: RefObject<HTMLInputElement | null>;
}) {
  const errorId = `${id}-error`;
  return (
    <div className="pt-1">
      <label
        htmlFor={id}
        className="flex min-h-11 cursor-pointer items-start gap-2.5 rounded-lg py-1.5 text-[12.5px] leading-relaxed text-soft"
      >
        <input
          ref={inputRef}
          id={id}
          suppressHydrationWarning
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className="mt-px h-6 w-6 shrink-0 cursor-pointer rounded-[5px] border border-line-strong bg-surface-2 accent-[var(--haze)]"
        />
        <span>
          Saya menyetujui{" "}
          <Link
            href="/syarat-ketentuan"
            className="font-semibold text-haze underline underline-offset-2 hover:text-fg"
          >
            Syarat &amp; Ketentuan
          </Link>{" "}
          dan{" "}
          <Link
            href="/syarat-ketentuan#data"
            className="font-semibold text-haze underline underline-offset-2 hover:text-fg"
          >
            Kebijakan Privasi
          </Link>{" "}
          SPNB DIGITAL.
        </span>
      </label>
      {error ? (
        <p id={errorId} role="alert" className="mt-1 text-[12px] font-semibold text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
