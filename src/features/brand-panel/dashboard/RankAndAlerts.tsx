"use client";

import Link from "next/link";
import { ArrowRight, CircleAlert, Info, Shirt, Sparkles, Trophy } from "lucide-react";
import { Card, SectionHeader } from "@/components/ui/Card";
import { Photo } from "@/components/ui/Photo";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn, formatRupee } from "@/lib/utils";
import { brandApi } from "../api";
import { useResource } from "../useResource";
import type { DashboardAlert } from "../types";

const loadRanking = brandApi.ranking;
const loadAlerts = brandApi.alerts;
const loadMissed = (token: string, signal: AbortSignal) => brandApi.missedPieces(token, 30, signal);

const monthName = (key: string) => new Date(`${key}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long" });

/** This month's rank, how far to the next place, and what would help most. */
export function RankCard() {
  const r = useResource(loadRanking);
  if (r.status === "loading") return <Skeleton className="h-48" />;
  if (!r.data) return null;
  const s = r.data;
  const change = s.rank && s.previous ? s.previous.rank - s.rank : 0;
  return (
    <Card strong className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="keycap flex size-11 items-center justify-center rounded-xl">
            <Trophy className="size-5 text-[#f6c453]" aria-hidden />
          </span>
          <div>
            <p className="text-[11px] uppercase tracking-[0.12em] text-muted">{monthName(s.month)} ranking</p>
            <p className="mt-0.5 text-2xl font-medium text-white">
              {s.rank ? (
                <>
                  #{s.rank} <span className="text-sm font-normal text-muted">of {s.of} brands</span>
                </>
              ) : (
                <span className="text-lg">Not ranked yet</span>
              )}
            </p>
            {change !== 0 && <p className={cn("text-xs", change > 0 ? "text-green" : "text-[#f6c453]")}>{change > 0 ? `Up ${change}` : `Down ${-change}`} from #{s.previous!.rank} last month</p>}
          </div>
        </div>
        <div className="text-right">
          <p className="text-[11px] uppercase tracking-[0.12em] text-muted">Score</p>
          <p className="mt-0.5 text-2xl font-medium tabular-nums text-white">{s.score.toLocaleString("en-IN")}</p>
          {s.next && <p className="text-xs text-accent-bright">{s.next.pointsNeeded.toLocaleString("en-IN")} points to #{s.next.rank}</p>}
        </div>
      </div>
      <div>
        <div className="flex justify-between text-[11px] text-muted">
          <span>Month so far</span>
          <span>Resets on the 1st</span>
        </div>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.06]" role="progressbar" aria-label="How far through the month" aria-valuenow={Math.round(s.monthProgress * 100)} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-gradient-to-r from-accent to-accent-bright" style={{ width: `${Math.max(2, s.monthProgress * 100)}%` }} />
        </div>
      </div>
      {s.tips.length > 0 && (
        <ul className="space-y-1.5">
          {s.tips.slice(0, 3).map((t) => (
            <li key={t} className="flex gap-2 text-xs text-subtle">
              <Sparkles className="mt-0.5 size-3.5 shrink-0 text-accent-bright" aria-hidden />
              {t}
            </li>
          ))}
        </ul>
      )}
      <Link href="/insights#ranking" className="inline-flex items-center gap-1 text-xs text-accent-bright hover:text-white">
        Where the score comes from <ArrowRight className="size-3.5" aria-hidden />
      </Link>
    </Card>
  );
}

const TONE: Record<DashboardAlert["tone"], { icon: typeof Info; cls: string }> = {
  good: { icon: Sparkles, cls: "text-green" },
  warn: { icon: CircleAlert, cls: "text-[#f6c453]" },
  info: { icon: Info, cls: "text-accent-bright" },
};

export function AlertsCard() {
  const a = useResource(loadAlerts);
  if (a.status === "loading") return <Skeleton className="h-48" />;
  const list = a.data ?? [];
  return (
    <Card className="space-y-3">
      <SectionHeader title="Needs a look" hint={list.length ? undefined : "Nothing right now"} />
      {list.length === 0 ? (
        <p className="text-sm text-muted">No launches due, nothing low on stock, no photo or link problems.</p>
      ) : (
        <ul className="divide-y divide-white/5">
          {list.map((al) => {
            const t = TONE[al.tone];
            const body = (
              <span className="flex gap-3 py-2.5">
                <t.icon className={cn("mt-0.5 size-4 shrink-0", t.cls)} aria-hidden />
                <span className="min-w-0">
                  <span className="block text-sm text-white">{al.title}</span>
                  {al.detail && <span className="block text-xs text-muted">{al.detail}</span>}
                </span>
              </span>
            );
            return <li key={al.id}>{al.href ? <Link href={al.href} className="block rounded-lg hover:bg-white/[0.03]">{body}</Link> : body}</li>;
          })}
        </ul>
      )}
    </Card>
  );
}

/** Pieces tried on often but rarely clicked: usually price, sizes or the first photo. */
export function MissedCard() {
  const m = useResource(loadMissed);
  if (m.status === "loading" || !m.data?.length) return null;
  return (
    <Card className="space-y-4">
      <SectionHeader title="Tried on, not clicked" hint="Last 30 days · lots of try-ons, few buy clicks" />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {m.data.map((p) => (
          <li key={p.id}>
            <span className="relative block aspect-[3/4] overflow-hidden rounded-(--radius-card) bg-[#0b0c22] ring-1 ring-white/10">
              {p.image ? <Photo src={p.image} alt={p.title} className="object-top" /> : <Shirt className="absolute inset-0 m-auto size-6 text-muted" aria-hidden />}
            </span>
            <span className="mt-2 block truncate text-sm text-white">{p.title}</span>
            <span className="block text-xs tabular-nums text-muted">
              {p.drapes} try-ons · {p.clicks} clicks ({p.clickRate}%)
            </span>
            <span className="block text-xs text-[#f6c453]">{p.reason}</span>
            {p.price > 0 && <span className="block text-[11px] text-muted">{formatRupee(p.price)}</span>}
          </li>
        ))}
      </ul>
    </Card>
  );
}
