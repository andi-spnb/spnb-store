import Link from "next/link";
import type { ReactNode } from "react";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-[72vh] w-full max-w-[460px] flex-col justify-center px-5 py-12">
      <Link href="/" className="mb-6 flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-full bg-[radial-gradient(circle_at_30%_20%,#fff,#c6dfef)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/logo.png" alt="" className="h-7 w-auto" width={427} height={691} />
        </span>
        <span className="leading-tight">
          <span className="block text-[13px] font-bold tracking-[0.08em]">SPNB DIGITAL</span>
          <span className="block text-[8.5px] font-semibold tracking-[0.2em] text-muted">TOKO PREMIUM</span>
        </span>
      </Link>
      <div className="glass rounded-3xl p-6 md:p-8">
        <h1 className="text-[24px] font-bold tracking-tight">{title}</h1>
        {subtitle ? <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{subtitle}</p> : null}
        <div className="mt-6">{children}</div>
      </div>
      {footer ? <div className="mt-5 text-center text-[13px] text-muted">{footer}</div> : null}
    </div>
  );
}
