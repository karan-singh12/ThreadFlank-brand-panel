"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Page frame: `head` over the body; scrolls the window, only AI Studio is fixed
export function BrandPage({ head, children, className, bodyClassName }: { head?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <div className={cn("flex flex-col gap-6", className)}>
      {head && <div className="relative z-20 space-y-5">{head}</div>}
      <div data-page-scroll className={cn("space-y-6 pb-16 md:pb-12", bodyClassName)}>
        {children}
      </div>
    </div>
  );
}

// The scroll container a page element sits in, for code that scrolls back to the top
export function scrollParent(el: Element | null): Element | Window {
  const box = el?.closest("[data-page-scroll]");
  // Brand pages scroll the window; a box only counts if it was given its own overflow
  return box && /auto|scroll/.test(getComputedStyle(box).overflowY) ? box : window;
}
