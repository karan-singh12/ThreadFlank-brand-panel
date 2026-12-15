"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The frame of every brand page. On desktop the window never scrolls: `head` (title, actions, tabs,
 * filters) stays put and only the body scrolls, inside the page. On phones it is an ordinary page.
 *
 * A layout whose own columns scroll (the store editor beside its preview) turns the body's overflow
 * off at that width through `bodyClassName` and marks each column `data-page-scroll`.
 */
export function BrandPage({ head, children, className, bodyClassName }: { head?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  // data-scrolled draws the edge under the header (.scroll-fade). Set on the DOM: no re-render per scroll.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => el.toggleAttribute("data-scrolled", el.scrollTop > 2);
    update();
    el.addEventListener("scroll", update, { passive: true });
    return () => el.removeEventListener("scroll", update);
  }, []);

  return (
    <div className={cn("flex flex-col gap-6 md:min-h-0 md:flex-1", className)}>
      {head && <div className="relative z-20 shrink-0 space-y-5">{head}</div>}
      <div ref={ref} data-page-scroll className={cn("scroll-area scroll-fade space-y-6 pb-16 md:-mx-3 md:min-h-0 md:flex-1 md:overflow-y-auto md:px-3 md:pb-10 md:pt-1", bodyClassName)}>
        {children}
      </div>
    </div>
  );
}

/** The scroll container a page element sits in (the window on phones), for code that scrolls back to the top. */
export function scrollParent(el: Element | null): Element | Window {
  const box = el?.closest("[data-page-scroll]");
  // Phones (below md) leave the box at overflow: visible and scroll the window.
  return box && /auto|scroll/.test(getComputedStyle(box).overflowY) ? box : window;
}
