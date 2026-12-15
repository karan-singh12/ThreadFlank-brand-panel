"use client";

import { useCallback, useLayoutEffect, useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { DEFAULT_THEME, THEME_COLOR, THEME_KEY, THEME_SCRIPT, type Theme } from "./theme";

const listeners = new Set<() => void>();

function readStoredTheme(): Theme {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === "light" || t === "dark" ? t : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

/** Sets <html data-theme> and the browser chrome colour; null puts the site back to its default dark. */
function applyTheme(theme: Theme | null) {
  const root = document.documentElement;
  if (theme) root.setAttribute("data-theme", theme);
  else root.removeAttribute("data-theme");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOR[theme ?? "dark"]);
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  // Another tab switched the theme.
  const onStorage = (e: StorageEvent) => {
    if (e.key !== THEME_KEY) return;
    applyTheme(readStoredTheme());
    onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, readStoredTheme, () => DEFAULT_THEME);
  const setTheme = useCallback((next: Theme) => {
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // Private mode: the switch still applies for this visit.
    }
    applyTheme(next);
    listeners.forEach((l) => l());
  }, []);
  return { theme, setTheme };
}

/**
 * Puts the stored theme on <html> for as long as the brand panel is mounted. The inline script covers
 * full page loads before paint; the layout effect covers client-side navigation into the panel and
 * React's dev remount, which clears attributes it doesn't own. Leaving the panel restores dark.
 */
export function ThemeScope() {
  useLayoutEffect(() => {
    applyTheme(readStoredTheme());
    return () => applyTheme(null);
  }, []);
  return (
    <script
      // Executes in the server HTML only; React warns about (and never runs) scripts it renders on the client.
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }}
    />
  );
}

/** Sun / moon button that flips the brand panel between light and dark. */
export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme();
  const light = theme === "light";
  const label = light ? "Switch to dark theme" : "Switch to light theme";
  return (
    <button
      type="button"
      onClick={() => setTheme(light ? "dark" : "light")}
      aria-label={label}
      title={label}
      className={cn(
        "flex size-10 items-center justify-center rounded-full border border-white/12 bg-surface/80 text-subtle shadow-(--shadow-soft) backdrop-blur-xl transition-colors hover:border-white/25 hover:text-white",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-bright",
        className
      )}
    >
      {light ? <Moon className="size-[18px]" strokeWidth={1.75} aria-hidden /> : <Sun className="size-[18px]" strokeWidth={1.75} aria-hidden />}
    </button>
  );
}
