import { cn } from "@/lib/utils";

// Rounded-square logo badge (`halo` for round slots). Keep in sync with Admin-panel's copy
export function LogoMark({ className, halo = false }: { className?: string; halo?: boolean }) {
  return (
    <span className={cn("relative inline-block shrink-0", className)} aria-hidden>
      {halo && <span className="absolute inset-0 rounded-full bg-[#6645eb]/25" />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo-emblem.webp"
        alt=""
        draggable={false}
        className={cn(
          "absolute select-none object-cover ring-1 ring-white/15",
          halo ? "inset-[6%] rounded-full" : "inset-0 rounded-[28%]",
        )}
      />
    </span>
  );
}
