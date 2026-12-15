"use client";

import { Crown, Trophy } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { cn, formatRupee } from "@/lib/utils";
import { BrandAvatar } from "../BrandAvatar";
import type { SpotlightWinners } from "../types";
import { cleanTitle, istTime, MEDAL, roundName } from "./parts";

type Winner = SpotlightWinners["slots"][number];

/**
 * This month's spotlight: who won each position of the last round and what they paid. The top
 * three stand on a podium; the rest follow as a ranked list.
 */
export function WinnersBoard({ data }: { data: SpotlightWinners | null }) {
  if (!data?.period) {
    return <EmptyState icon={Trophy} title="No winners yet" description="Winners show here when this month's auction closes, an hour before the month ends." className="py-16" />;
  }
  const top = [2, 1, 3].map((rank) => data.slots.find((s) => s.rank === rank)).filter((s): s is Winner => Boolean(s));
  const rest = data.slots.filter((s) => s.rank > 3);

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted">
        On the Discover runway for <span className="text-white">{roundName(data.period)}</span>
        {data.closedAt && <> · announced {istTime(data.closedAt)}</>}
      </p>

      <div className="grid grid-cols-3 items-end gap-2.5 sm:gap-5">
        {top.map((w) => (
          <Podium key={w.rank} w={w} />
        ))}
      </div>

      {rest.length > 0 && (
        <ol className="card-violet divide-y divide-white/6 overflow-hidden rounded-(--radius-panel)">
          {rest.map((w) => (
            <li key={w.rank} className={cn("flex items-center gap-3 px-4 py-3 sm:gap-4 sm:px-5", w.you && "bg-green/[0.05]")}>
              <span className="w-7 shrink-0 text-sm font-medium tabular-nums text-muted">{w.rank}</span>
              {w.brand ? <BrandAvatar name={w.brand.name} src={w.brand.logoUrl ?? undefined} className="size-9 text-sm" /> : <span className="size-9 shrink-0 rounded-full border border-dashed border-white/15" aria-hidden />}
              <div className="min-w-0 flex-1">
                <p className={cn("flex items-center gap-2 truncate text-sm", w.brand ? "text-white" : "text-muted")}>
                  {w.brand?.name ?? "Unsold"}
                  {w.you && <YouTag />}
                </p>
                <p className="truncate text-xs text-muted">{cleanTitle(w.title, w.rank)}</p>
              </div>
              <span className="text-sm font-medium tabular-nums text-white">{w.amount != null ? formatRupee(w.amount) : "—"}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function YouTag() {
  return (
    <span className="inline-flex h-5 shrink-0 items-center gap-1 rounded-full bg-green/10 px-2 text-[10px] font-medium text-green ring-1 ring-green/30">
      <Crown className="size-2.5" aria-hidden /> You
    </span>
  );
}

const STEP_HEIGHT: Record<number, string> = { 1: "h-24 sm:h-28", 2: "h-16 sm:h-20", 3: "h-12 sm:h-14" };

function Podium({ w }: { w: Winner }) {
  const m = MEDAL[w.rank];
  const first = w.rank === 1;
  return (
    <div className="flex min-w-0 flex-col items-center">
      <div className="relative flex w-full flex-col items-center px-1 pb-4 text-center">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-2 mx-auto size-28 rounded-full blur-2xl sm:size-36" style={{ background: `radial-gradient(circle, ${m.glow}, transparent 70%)` }} />
        {first && <Crown className={cn("relative mb-1.5 size-5 sm:size-6", m.text)} aria-hidden />}
        <span className="relative">
          {w.brand ? (
            <BrandAvatar name={w.brand.name} src={w.brand.logoUrl ?? undefined} className={cn("ring-2", m.ring, first ? "size-16 text-xl sm:size-20 sm:text-2xl" : "size-12 text-base sm:size-16 sm:text-lg")} />
          ) : (
            <span className={cn("block rounded-full border border-dashed border-white/20", first ? "size-16 sm:size-20" : "size-12 sm:size-16")} aria-hidden />
          )}
          {/* On the avatar, so the three columns keep the same height. */}
          {w.you && (
            <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-canvas">
              <YouTag />
            </span>
          )}
        </span>
        <p className={cn("relative mt-3.5 flex max-w-full items-center justify-center gap-1.5 truncate font-medium", first ? "text-sm sm:text-base" : "text-xs sm:text-sm", w.brand ? "text-white" : "text-muted")}>
          <span className="truncate">{w.brand?.name ?? "Unsold"}</span>
        </p>
        <p className={cn("relative mt-1 font-medium tabular-nums", first ? "text-lg sm:text-2xl" : "text-sm sm:text-lg", m.text)}>{w.amount != null ? formatRupee(w.amount) : "—"}</p>
        <p className="relative mt-0.5 hidden max-w-full truncate text-[11px] text-muted sm:block">{cleanTitle(w.title, w.rank)}</p>
      </div>
      <div className={cn("flex w-full items-start justify-center rounded-t-2xl border-x border-t border-white/10 bg-linear-to-b to-transparent pt-2", m.step, STEP_HEIGHT[w.rank])}>
        <span className={cn("text-2xl font-semibold tabular-nums sm:text-3xl", m.text)}>{w.rank}</span>
      </div>
    </div>
  );
}
