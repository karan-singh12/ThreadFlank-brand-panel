"use client";

import { useId, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import Link from "next/link";
import { LoaderCircle, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { FilterMenu } from "./FilterMenu";

// Compact in-app form controls. The auth forms keep their larger TextField.

const fieldBase =
  "w-full rounded-xl border border-white/10 bg-control text-sm text-white shadow-(--shadow-control) outline-none transition placeholder:text-muted/70 hover:border-white/20 focus:border-accent-bright/70 focus:ring-4 focus:ring-accent/20";

export function Label({ htmlFor, children }: { htmlFor?: string; children: ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="text-xs font-medium uppercase tracking-[0.08em] text-muted">
      {children}
    </label>
  );
}

export function Field({ label, hint, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Label htmlFor={id}>{label}</Label>
      <input id={id} className={cn(fieldBase, "h-11 px-3.5")} {...props} />
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function TextArea({ label, className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Label htmlFor={id}>{label}</Label>
      <textarea id={id} rows={3} className={cn(fieldBase, "resize-none px-3.5 py-3")} {...props} />
    </div>
  );
}

export function SelectField({
  label,
  options,
  className,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string; options: readonly { value: string; label: string }[] }) {
  const id = useId();
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Label htmlFor={id}>{label}</Label>
      <select id={id} className={cn(fieldBase, "h-11 appearance-none px-3.5 [&>option]:bg-surface")} {...props}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

const buttonVariants = {
  primary: "btn-primary",
  light: "btn-light",
  ghost: "border border-white/12 bg-ghost text-subtle shadow-(--shadow-control) hover:border-white/25 hover:text-white",
  danger: "border border-red-400/30 text-red-300 hover:bg-red-500/10",
};

export function ActionButton({
  variant = "primary",
  loading = false,
  className,
  children,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof buttonVariants; loading?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={cn(
        "inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-sm font-medium transition-[filter,background-color,border-color,color] duration-200",
        "hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:brightness-100",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-bright",
        buttonVariants[variant],
        className
      )}
      {...props}
    >
      {loading && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

/** Single-choice pill row. */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: readonly { id: T; label: string }[];
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("flex flex-wrap gap-2", className)}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "h-9 rounded-full border px-4 text-sm transition-colors",
            value === o.id ? "border-transparent chip-on" : "border-white/12 bg-ghost text-subtle hover:border-white/25 hover:text-white"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/**
 * Section switcher for a page or dialog: the shopper app's glass-pill tab bar. With more than
 * three sections it turns into a dropdown on phones instead of a row that scrolls sideways.
 * Use FilterMenu (not this) to narrow a list.
 */
export function Tabs<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: readonly { id: T; label: string }[];
  label: string;
  className?: string;
}) {
  const collapse = options.length > 3;
  return (
    <div className={className}>
      {collapse && (
        <FilterMenu label={label} value={value} onChange={onChange} options={options.map((o) => ({ value: o.id, label: o.label }))} className="sm:hidden" />
      )}
      <div role="tablist" aria-label={label} className={cn("glass-pill seg-track no-scrollbar w-fit max-w-full gap-1 overflow-x-auto rounded-full p-1", collapse ? "hidden sm:flex" : "flex")}>
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={value === o.id}
            onClick={() => onChange(o.id)}
            className={cn(
              "h-9 shrink-0 whitespace-nowrap rounded-full px-5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-bright",
              value === o.id ? "seg-on font-medium" : "text-subtle hover:text-white"
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Search box for list toolbars, with a clear button once there's text. */
export function SearchField({
  value,
  onChange,
  label,
  placeholder,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  placeholder?: string;
  className?: string;
}) {
  return (
    <label className={cn("relative block", className)}>
      <span className="sr-only">{label}</span>
      <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-11 w-full rounded-full border border-white/10 bg-control pl-11 pr-10 text-sm text-white shadow-(--shadow-control) outline-none transition-colors placeholder:text-muted hover:border-white/20 focus:border-accent-bright/70 focus:ring-4 focus:ring-accent/15 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button type="button" onClick={() => onChange("")} aria-label="Clear search" className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:text-white">
          <X className="size-4" aria-hidden />
        </button>
      )}
    </label>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "error" | "success"; children: ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-xl border px-3.5 py-2.5 text-sm",
        tone === "error" && "border-red-400/30 bg-red-500/10 text-red-200",
        tone === "success" && "border-green/30 bg-green/10 text-green",
        tone === "info" && "border-white/10 bg-control text-subtle"
      )}
    >
      {withUpgradeLink(children)}
    </p>
  );
}

const UPGRADE = "Upgrade in Billing.";

/** A plan-limit message ends with "Upgrade in Billing."; make that a link to the Billing page. */
function withUpgradeLink(children: ReactNode) {
  if (typeof children !== "string" || !children.endsWith(UPGRADE)) return children;
  return (
    <>
      {children.slice(0, -UPGRADE.length)}
      <Link href="/billing" className="font-medium text-white underline underline-offset-2">
        Upgrade in Billing
      </Link>
      .
    </>
  );
}
