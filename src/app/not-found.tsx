import type { Metadata } from "next";
import Link from "next/link";
import { LogoMark } from "@/components/ui/LogoMark";

export const metadata: Metadata = { title: "Page not found — Threadflank for brands", robots: { index: false } };

/** The panel's own 404: the dark brand page with a way back, instead of the framework's plain white one. */
export default function NotFound() {
  return (
    <main data-theme="dark" className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-canvas px-6 text-center">
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-[-240px] h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-accent/20 blur-[150px]" />
      <LogoMark className="relative size-12" />
      <p className="relative mt-8 text-xs font-medium uppercase tracking-[0.18em] text-subtle">Error 404</p>
      <h1 className="relative mt-3 text-h3 font-medium text-white">This page doesn&apos;t exist</h1>
      <p className="relative mt-2 max-w-[400px] text-sm text-muted">The link may be old, or the page may have moved. Your dashboard has everything in one place.</p>
      <div className="relative mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link href="/dashboard" className="btn-primary inline-flex h-11 items-center rounded-full px-6 text-sm font-medium">
          Go to dashboard
        </Link>
        <Link href="/ai-studio" className="inline-flex h-11 items-center rounded-full border border-white/15 px-6 text-sm text-white transition-colors hover:bg-white/8">
          Video shoot
        </Link>
      </div>
    </main>
  );
}
