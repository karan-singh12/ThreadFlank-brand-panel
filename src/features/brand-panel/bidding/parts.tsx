"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { BidSlot } from "../types";

/** "Hero Runway Board #1" → "Hero Runway Board": the rank is shown on its own. */
export const cleanTitle = (title: string | undefined, rank: number) => (title ?? "").replace(new RegExp(`\\s*#${rank}$`), "").trim() || `Position ${rank}`;

/** "January 2027 runway" → "January 2027"; other labels are kept as they are. */
export const roundName = (label: string) => label.replace(/\s+runway$/i, "");

export const pad2 = (n: number) => String(n).padStart(2, "0");

export const istTime = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/** Gold, silver and bronze for the top three; the rest share the violet keycap. */
export const MEDAL: Record<number, { text: string; ring: string; glow: string; step: string }> = {
  1: { text: "text-medal-1", ring: "ring-medal-1/70", glow: "rgba(246,215,122,0.22)", step: "from-medal-1/25" },
  2: { text: "text-medal-2", ring: "ring-medal-2/60", glow: "rgba(223,226,238,0.16)", step: "from-medal-2/20" },
  3: { text: "text-medal-3", ring: "ring-medal-3/60", glow: "rgba(226,162,115,0.18)", step: "from-medal-3/20" },
};

/** Days, hours, minutes and seconds left, ticking each second. */
export function Countdown({ endsAt }: { endsAt: string }) {
  const end = new Date(endsAt).getTime();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, end - now);
  const parts = [
    { v: Math.floor(left / 86_400_000), l: "Days" },
    { v: Math.floor(left / 3_600_000) % 24, l: "Hrs" },
    { v: Math.floor(left / 60_000) % 60, l: "Min" },
    { v: Math.floor(left / 1000) % 60, l: "Sec" },
  ];
  return (
    <div className="card-violet-strong rounded-(--radius-panel) p-4 sm:p-5" role="timer" aria-label={`Bidding closes ${istTime(endsAt)}`}>
      <p className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] text-muted">
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-green/60" />
          <span className="relative inline-flex size-2 rounded-full bg-green" />
        </span>
        Bidding closes in
      </p>
      <div className="mt-3 flex items-start gap-2 sm:gap-2.5" aria-hidden>
        {parts.map((p, i) => (
          <div key={p.l} className="flex items-start gap-2 sm:gap-2.5">
            {i > 0 && <span className="pt-2 text-xl text-white/25">:</span>}
            <div className="text-center">
              <span className="keycap flex h-14 w-14 items-center justify-center rounded-xl text-2xl font-medium tabular-nums text-white sm:h-16 sm:w-16 sm:text-[28px]">{pad2(p.v)}</span>
              <span className="mt-1.5 block text-[10px] uppercase tracking-[0.14em] text-muted">{p.l}</span>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-subtle">{istTime(endsAt)} IST</p>
    </div>
  );
}

export function StatusPill({ status, className }: { status: BidSlot["status"]; className?: string }) {
  if (status === "open") return null;
  const winning = status === "winning";
  const Icon = winning ? CheckCircle2 : AlertTriangle;
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium ring-1",
        winning ? "bg-green/10 text-green ring-green/30" : "bg-gold/10 text-gold ring-gold/30",
        className
      )}
    >
      <Icon className="size-3" aria-hidden />
      {winning ? "You lead" : "Outbid"}
    </span>
  );
}
