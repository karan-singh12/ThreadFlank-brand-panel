"use client";

import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { LoaderCircle, X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Closes a popover on an outside click or Escape. */
export function useDismiss<T extends HTMLElement>(open: boolean, close: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => ref.current && !ref.current.contains(e.target as Node) && close();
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
 * AI Studio's building blocks. Each tool is one navy workspace (`Workspace`) split into panes by
 * hairlines, never boxes inside boxes. Fields sit a step lighter than the panel; "selected" and the
 * main action are white in dark (the indigo button and an indigo ring in light). No purple,
 * gradients or glows.
 */

/** `bare`: no box at all; the workspace sits straight on the page (it keeps the desk's colours). */
export function Workspace({ className, bare, children }: { className?: string; bare?: boolean; children: ReactNode }) {
  return <div className={cn("desk", bare ? "bg-transparent! bg-none! shadow-none!" : "rounded-(--radius-panel) border border-edge", className)}>{children}</div>;
}

/** The ring on a pickable tile: the pick colour when chosen, a hairline otherwise. */
export const pickRing = (on: boolean) => (on ? "ring-2 ring-pick" : "ring-1 ring-edge hover:ring-fg-3");

/**
 * One pane of an editor: a header row (title, meta, actions) over a body that scrolls on its own,
 * so the page around it never has to. `area` names its slot in the editor grid (globals.css).
 */
export function Pane({
  area,
  title,
  meta,
  actions,
  className,
  bodyClassName,
  children,
}: {
  area?: string;
  title?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  className?: string;
  bodyClassName?: string;
  children: ReactNode;
}) {
  return (
    <section data-area={area} className={cn("flex min-h-0 flex-col", className)}>
      {(title || actions) && (
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-edge px-4">
          {title && <h2 className="truncate text-[13px] font-semibold text-fg">{title}</h2>}
          {meta !== undefined && <span className="truncate text-xs text-fg-3 tabular-nums">{meta}</span>}
          {actions && <div className="ml-auto flex shrink-0 items-center gap-1">{actions}</div>}
        </header>
      )}
      <div className={cn("scroll-area min-h-0 flex-1 overflow-y-auto", bodyClassName)}>{children}</div>
    </section>
  );
}

/** A labelled group of controls inside a pane. */
export function Section({ label, meta, action, className, children }: { label: string; meta?: ReactNode; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={cn("space-y-2.5", className)}>
      <div className="flex min-h-5 items-center gap-2">
        <p className="text-xs font-medium text-fg-2">{label}</p>
        {meta !== undefined && <span className="truncate text-[11px] text-fg-3 tabular-nums">{meta}</span>}
        {action && <span className="ml-auto shrink-0">{action}</span>}
      </div>
      {children}
    </div>
  );
}

export type PaneTab<T extends string> = { id: T; label: ReactNode; className?: string; disabled?: boolean };

/** Which pane is showing, where only one fits: a full-width segmented row. */
export function PaneTabs<T extends string>({
  area,
  value,
  onChange,
  options,
  label,
  className,
}: {
  area?: string;
  value: T;
  onChange: (v: T) => void;
  options: readonly PaneTab<T>[];
  label: string;
  className?: string;
}) {
  return (
    <div data-area={area} role="tablist" aria-label={label} className={cn("seg-track flex gap-1 rounded-full border border-edge bg-field p-1", className)}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={value === o.id}
          disabled={o.disabled}
          onClick={() => onChange(o.id)}
          className={cn(
            "flex h-8 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium transition-colors disabled:opacity-40",
            value === o.id ? "seg-on" : "text-fg-2 hover:text-fg",
            o.className
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Chip({ on, onClick, children, className, ...rest }: { on: boolean; onClick: () => void; children: ReactNode; className?: string } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick">) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40",
        on ? "border-transparent chip-on font-medium" : "border-edge bg-field text-fg-2 hover:border-fg-3 hover:text-fg",
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/** A pill row where exactly one option is on. */
export function Switcher<T extends string>({ value, onChange, options, label, className }: { value: T; onChange: (v: T) => void; options: readonly { id: T; label: ReactNode }[]; label: string; className?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("no-scrollbar inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-edge bg-field p-1 seg-track", className)}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn("flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-colors", value === o.id ? "seg-on" : "text-fg-2 hover:text-fg")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** A round icon button for pane headers and tool rows. */
export function IconButton({ label, className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn("flex size-8 shrink-0 items-center justify-center rounded-full text-fg-2 transition-colors hover:bg-field-hi hover:text-fg disabled:pointer-events-none disabled:opacity-35", className)}
      {...props}
    >
      {children}
    </button>
  );
}

const fieldCls =
  "w-full rounded-xl border border-edge bg-field px-3.5 text-sm text-fg outline-none transition placeholder:text-fg-3 hover:border-fg-3 focus:border-white/40 focus:ring-3 focus:ring-white/8";

export function StudioInput({ label, value, onChange, max, placeholder, autoFocus }: { label?: string; value: string; onChange: (v: string) => void; max: number; placeholder?: string; autoFocus?: boolean }) {
  const input = <input autoFocus={autoFocus} value={value} onChange={(e) => onChange(e.target.value)} maxLength={max} placeholder={placeholder} aria-label={label ? undefined : placeholder} className={cn(fieldCls, "h-10")} />;
  if (!label) return input;
  return (
    <label className="block space-y-1.5">
      <span className="flex items-center justify-between gap-2 text-xs font-medium text-fg-2">
        {label}
        {value.length > max * 0.7 && <span className="font-normal text-fg-3 tabular-nums">{max - value.length}</span>}
      </span>
      {input}
    </label>
  );
}

export function StudioTextArea({ label, value, onChange, max, placeholder, rows = 2 }: { label: string; value: string; onChange: (v: string) => void; max: number; placeholder?: string; rows?: number }) {
  return (
    <label className="block space-y-1.5">
      <span className="flex items-center justify-between gap-2 text-xs font-medium text-fg-2">
        {label}
        {value.length > max * 0.7 && <span className="font-normal text-fg-3 tabular-nums">{max - value.length}</span>}
      </span>
      <textarea rows={rows} value={value} onChange={(e) => onChange(e.target.value)} maxLength={max} placeholder={placeholder} className={cn(fieldCls, "resize-none py-2.5")} />
    </label>
  );
}

export function StudioButton({ loading, variant = "primary", className, children, disabled, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; variant?: "primary" | "secondary" }) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={cn(
        "inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-sm font-medium transition-colors disabled:cursor-not-allowed",
        variant === "primary" ? "studio-primary disabled:bg-field-hi disabled:text-fg-3" : "border border-edge bg-field text-fg hover:border-fg-3 disabled:opacity-45",
        className
      )}
      {...props}
    >
      {loading && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

/** A short status line under a control: plain text, never a coloured banner. */
export function Hint({ tone = "faint", children, className }: { tone?: "faint" | "warn" | "error" | "ok"; children: ReactNode; className?: string }) {
  return <p className={cn("text-xs", tone === "warn" ? "text-gold" : tone === "error" ? "text-red-300" : tone === "ok" ? "text-green" : "text-fg-3", className)}>{children}</p>;
}

/** A problem with the last action, over the top of the workspace so nothing below it moves. */
export function ErrorBar({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div role="alert" className="absolute left-1/2 top-3 z-40 flex w-max max-w-[min(560px,calc(100%-1.5rem))] -translate-x-1/2 items-start gap-3 rounded-xl border border-red-400/30 bg-panel py-2.5 pl-3.5 pr-2 text-sm text-red-300 shadow-(--shadow-pop)">
      <span className="min-w-0 flex-1 pt-px">{message}</span>
      <button type="button" onClick={onClose} aria-label="Dismiss" className="flex size-6 shrink-0 items-center justify-center rounded-full text-fg-3 hover:bg-field-hi hover:text-fg">
        <X className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}

/** A small label on a photo or video: dark glass whatever the theme. */
export function MediaBadge({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("rounded-full bg-black/60 px-1.5 py-0.5 text-[10px] font-medium text-snow tabular-nums backdrop-blur-sm", className)}>{children}</span>;
}
