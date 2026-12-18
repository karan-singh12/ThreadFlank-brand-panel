"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Coins, LogOut, Settings } from "lucide-react";
import { LogoMark } from "@/components/ui/LogoMark";
import { Wordmark } from "@/components/ui/Wordmark";
import { ErrorState } from "@/components/ui/EmptyState";
import { Notice } from "@/components/ui/Controls";
import { PageSkeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthProvider";
import { cn } from "@/lib/utils";
import { BrandAvatar } from "./BrandAvatar";
import { BrandSettings } from "./BrandSettings";
import { useBrandPanel } from "./BrandPanelProvider";
import { BRAND_MENU, BRAND_NAV, isFillRoute, isNavActive } from "./nav";
import { ThemeToggle } from "@/features/theme/useTheme";

/** Closes a popover on outside click or Escape. */
function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
}

/**
 * The brand panel's frame, identical to the shopper app's: floating header with a centred pill
 * nav, an avatar menu on the right, and a bottom tab bar on phones.
 */
export function BrandShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { status, error, reload, brand } = useBrandPanel();
  // AI Studio is a workspace: one screen tall from tablets up, never scrolling the window there.
  // On phones it scrolls the window like every other page (an inner scroller trapped touch).
  const fill = isFillRoute(pathname);

  // The header floats over the page; once content scrolls under it, give it a backdrop.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    // AI Studio (video and model shoot) is one screen tall from md up. Every other page, and AI Studio on phones, scrolls the window.
    <div data-app className={cn("relative flex flex-col", fill ? "min-h-dvh md:h-dvh md:overflow-hidden" : "min-h-dvh")}>
      <div aria-hidden className="dark-only pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-[-280px] h-[460px] w-[900px] -translate-x-1/2 rounded-full bg-accent/20 blur-[150px]" />
        <div className="absolute -left-[12%] top-[18%] h-[50%] w-[40%] rounded-full bg-[#6645eb]/10 blur-[140px]" />
        <div className="absolute -right-[10%] bottom-[-18%] h-[55%] w-[40%] rounded-full bg-[#1f8fff]/8 blur-[150px]" />
      </div>

      <header
        className={cn(
          "sticky top-0 z-50 h-(--app-header) shrink-0 border-b border-white/8 pt-[env(safe-area-inset-top)] backdrop-blur-xl transition-colors",
          scrolled ? "bg-canvas/85" : "bg-canvas/75"
        )}
      >
        <div className="relative mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-8">
          <Link href="/dashboard" aria-label="Threadflank dashboard" className="flex shrink-0 items-center gap-2.5 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent-bright">
            <LogoMark className="size-9" />
            {/* The centred nav pill needs the room between 768 and 1180px, so the wordmark shows on
                phones (no pill there) and on wide screens only, never cut off under the pill. */}
            <Wordmark className="text-title font-medium text-white md:hidden min-[1180px]:inline" />
          </Link>

          <nav
            aria-label="Main"
            className="absolute left-1/2 top-1/2 hidden h-11 -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full border border-white/12 bg-surface/85 px-1.5 shadow-(--shadow-float) backdrop-blur-xl seg-track md:flex"
          >
            {BRAND_NAV.map((item) => {
              const active = isNavActive(pathname, item.href);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  title={item.label}
                  className={cn(
                    "flex h-9 items-center gap-2 whitespace-nowrap rounded-full px-3 text-sm transition-colors lg:px-4",
                    active ? "seg-on font-medium" : "text-subtle hover:bg-white/[0.06] hover:text-white"
                  )}
                >
                  <item.icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
                  {/* Tablets: icons only, so five tabs fit beside the logo and the avatar. */}
                  <span className="sr-only lg:not-sr-only">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <ThemeToggle />
            <ProfileMenu />
          </div>
        </div>
      </header>

      <div className={cn("relative flex flex-1 flex-col md:pb-0", fill ? "flex-1 pb-[calc(var(--app-tabbar)+1rem)] md:min-h-0" : "pb-[calc(var(--app-tabbar)+1rem)]")}>
        <main className={cn("mx-auto flex w-full max-w-[1280px] flex-1 flex-col px-4 sm:px-8", fill ? "flex-1 pt-3 md:min-h-0 md:max-w-none md:pl-8 md:pr-0 md:pt-5" : "pt-6 md:pt-8")}>
          {status === "loading" ? (
            <PageSkeleton />
          ) : status === "error" || !brand ? (
            <ErrorState message={error || "We couldn't load your brand."} onRetry={reload} className="py-16" />
          ) : (
            <div key={pathname} className={cn("animate-fade-in flex flex-col", fill ? "flex-1 gap-3 md:min-h-0" : "gap-6")}>
              {brand.status === "PENDING" && (
                <div className="shrink-0">
                  <Notice tone="info">
                    Your email is verified and your brand is under review. You can set everything up now; your brand, catalog and drops
                    become visible to shoppers once our team approves it.
                  </Notice>
                </div>
              )}
              {children}
            </div>
          )}
        </main>
      </div>

      <nav
        aria-label="Mobile Navigation"
        data-tabbar
        className="fixed inset-x-0 bottom-0 z-50 flex h-(--app-tabbar) items-start justify-around border-t border-white/10 bg-canvas px-2 pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {BRAND_NAV.map((item) => {
          const active = isNavActive(pathname, item.href);
          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn("flex h-16 flex-1 flex-col items-center justify-center gap-1 text-center transition-colors", active ? "font-medium text-white" : "text-subtle hover:text-white")}
            >
              <span className={cn("flex size-8 items-center justify-center rounded-full transition-all", active ? "chip-on" : "text-muted")}>
                <item.icon className="size-[18px]" strokeWidth={active ? 2.25 : 1.75} aria-hidden />
              </span>
              <span className="text-xs leading-none tracking-tight">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

/** Avatar button with the brand's account menu, like the shopper app's profile menu. */
function ProfileMenu() {
  const pathname = usePathname();
  const { brand } = useBrandPanel();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const close = () => setOpen(false);
  const ref = useDismiss(open, close);
  const name = brand?.name ?? user?.username ?? "";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Account menu"
        aria-expanded={open}
        aria-controls="brand-menu"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex size-10 items-center justify-center rounded-full border border-white/12 bg-surface/80 p-0.5 shadow-(--shadow-soft) backdrop-blur-xl transition-all hover:scale-105 hover:border-white/30",
          open && "border-accent-bright/60 ring-2 ring-accent-bright/30"
        )}
      >
        <BrandAvatar name={name || "?"} src={brand?.logo} className="size-[34px] ring-0" />
      </button>

      {open && (
        <div
          id="brand-menu"
          // Never taller than the space under the header (and above the phone tab bar), so Sign out
          // is always reachable: the name stays on top, Sign out at the bottom, and the middle scrolls.
          className="absolute right-0 top-[calc(100%+10px)] flex max-h-[calc(100dvh-var(--app-header)-var(--app-tabbar)-1rem)] w-[264px] origin-top-right flex-col overflow-hidden rounded-(--radius-panel) border border-white/10 bg-surface p-2 shadow-(--shadow-pop) backdrop-blur-xl md:max-h-[calc(100dvh-var(--app-header)-1.5rem)]"
        >
          <div className="flex shrink-0 items-center gap-3 px-3 pb-3 pt-2">
            <BrandAvatar name={name || "?"} src={brand?.logo} className="size-10" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{name}</p>
              <p className="truncate text-xs text-muted">{user?.email}</p>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <Link
            href="/billing"
            onClick={close}
            className="mx-1 mb-1 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm transition-colors hover:border-white/25"
          >
            <span className="flex items-center gap-2 text-white">
              <Coins className="size-4 text-cyan" strokeWidth={1.75} />
              {brand ? `${brand.aiCredits} AI credits` : "AI credits"}
            </span>
            <span className="text-xs text-accent-bright">Buy more</span>
          </Link>

          <div className="mt-2 flex flex-col border-t border-white/8 pt-2">
            {BRAND_MENU.map((item) => {
              const active = isNavActive(pathname, item.href);
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={close}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-10 items-center gap-3 rounded-xl px-3 text-sm transition-colors hover:bg-white/6 hover:text-white",
                    active ? "bg-white/6 text-white" : "text-subtle"
                  )}
                >
                  <item.icon className="size-4" strokeWidth={1.75} aria-hidden />
                  {item.label}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => {
                close();
                setSettingsOpen(true);
              }}
              disabled={!brand}
              className="flex h-10 items-center gap-3 rounded-xl px-3 text-sm text-subtle transition-colors hover:bg-white/6 hover:text-white disabled:opacity-60"
            >
              <Settings className="size-4" strokeWidth={1.75} />
              Store settings
            </button>
          </div>
          </div>

          <div className="mt-2 shrink-0 border-t border-white/8 pt-2">
            <button
              type="button"
              onClick={() => {
                close();
                logout();
              }}
              className="flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm text-red-300 transition-colors hover:bg-red-500/10"
            >
              <LogOut className="size-4" strokeWidth={1.75} />
              Sign out
            </button>
          </div>
        </div>
      )}

      <BrandSettings open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}
