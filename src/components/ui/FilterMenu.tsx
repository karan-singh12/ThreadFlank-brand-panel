"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type FilterOption<T extends string = string> = { value: T; label: string; count?: number };

/**
 * Labelled dropdown for list filters (ported from the shopper app's store filters). The trigger
 * shows the label until a value is picked, then the value itself; `allLabel` (when given) is the
 * "no filter" option, whose value is "".
 */
export function FilterMenu<T extends string>({
  label,
  value,
  options,
  onChange,
  allLabel,
  className,
}: {
  label: string;
  value: T | "";
  options: readonly FilterOption<T>[];
  onChange: (v: T) => void;
  allLabel?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const listId = useId();

  const items: readonly FilterOption<string>[] = allLabel ? [{ value: "", label: allLabel }, ...options] : options;
  const picked = options.find((o) => o.value === value);
  const filtered = Boolean(allLabel) && Boolean(value);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = () => {
    // Open towards the side with room, so the menu never runs off a phone screen.
    const r = ref.current?.getBoundingClientRect();
    if (r) setAlignRight(r.left + 256 > window.innerWidth - 16);
    setOpen((v) => !v);
  };

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={toggle}
        className={cn(
          "flex h-11 max-w-[240px] items-center gap-2 rounded-full border px-4 text-xs transition-colors",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-bright",
          filtered ? "border-accent-bright/60 bg-accent/15 text-white" : "border-white/10 bg-control text-subtle shadow-(--shadow-control) hover:bg-control-hi hover:text-white",
          open && "border-accent-bright/70 text-white"
        )}
      >
        <span className="truncate">
          {filtered || !allLabel ? (
            <>
              <span className="text-muted">{label}: </span>
              {picked?.label ?? value}
            </>
          ) : (
            label
          )}
        </span>
        <ChevronDown className={cn("size-3.5 shrink-0 text-muted transition-transform", open && "rotate-180")} aria-hidden />
      </button>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className={cn(
            "absolute top-[calc(100%+8px)] z-30 max-h-72 w-64 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-(--radius-card) border border-white/10 bg-surface p-1.5 shadow-(--shadow-pop)",
            alignRight ? "right-0" : "left-0"
          )}
        >
          {items.map((o) => {
            const on = o.value === value;
            return (
              <li key={o.value || "__all"}>
                <button
                  type="button"
                  role="option"
                  aria-selected={on}
                  onClick={() => {
                    onChange(o.value as T);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex h-9 w-full items-center gap-2 rounded-lg px-3 text-left text-sm transition-colors",
                    on ? "bg-accent/20 text-white" : "text-subtle hover:bg-white/6 hover:text-white"
                  )}
                >
                  <span className="min-w-0 flex-1 truncate">{o.label}</span>
                  {o.count !== undefined && <span className="text-xs tabular-nums text-muted">{o.count.toLocaleString("en-IN")}</span>}
                  {on && <Check className="size-4 shrink-0 text-accent-bright" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
