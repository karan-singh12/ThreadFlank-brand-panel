"use client";

import Link from "next/link";
import { ArrowUpRight, ArrowDownRight, CheckCircle2, ChevronRight, CircleAlert, Info, Shirt, Sparkles } from "lucide-react";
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

/** This month's rank, the move since last month, and the points to the next place. */
export function RankCard() {
  const r = useResource(loadRanking);
  if (r.status === "loading") return <Skeleton className="h-64" />;
  if (!r.data) return null;
  const s = r.data;
  const change = s.rank && s.previous ? s.previous.rank - s.rank : 0;
  return (
    <Card strong className="relative flex flex-col overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute -right-14 -top-14 size-44 rounded-full bg-[radial-gradient(circle,rgba(246,196,83,0.18),transparent_70%)] blur-2xl" />
      <SectionHeader title={`${monthName(s.month)} ranking`} />
      <div className="relative mt-4 flex items-end gap-3">
        {s.rank ? (
          <>
            <span className="text-[56px] font-semibold leading-none tracking-tight tabular-nums text-medal-1">#{s.rank}</span>
            <span className="pb-1.5 text-sm text-muted">of {s.of}</span>
          </>
        ) : (
          <span className="text-2xl font-medium text-white">Not ranked yet</span>
        )}
        {change !== 0 && (
          <span className={cn("mb-2 ml-auto inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1", change > 0 ? "bg-green/10 text-green ring-green/30" : "bg-gold/10 text-gold ring-gold/30")}>
            {change > 0 ? <ArrowUpRight className="size-3.5" aria-hidden /> : <ArrowDownRight className="size-3.5" aria-hidden />}
            {Math.abs(change)}
          </span>
        )}
      </div>
      <div className="relative mt-5">
        <div className="flex justify-between text-[11px] text-muted">
          <span className="tabular-nums">{s.score.toLocaleString("en-IN")} points</span>
          {s.next && <span className="text-accent-bright tabular-nums">{s.next.pointsNeeded.toLocaleString("en-IN")} to #{s.next.rank}</span>}
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/6" role="progressbar" aria-label="Month so far" aria-valuenow={Math.round(s.monthProgress * 100)} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-linear-to-r from-[#b98a2f] to-[#f6d77a]" style={{ width: `${Math.max(2, s.monthProgress * 100)}%` }} />
        </div>
      </div>
      {s.tips[0] && (
        <p className="relative mt-4 flex gap-2 text-xs text-subtle">
          <Sparkles className="mt-0.5 size-3.5 shrink-0 text-accent-bright" aria-hidden />
          {s.tips[0]}
        </p>
      )}
      <Link href="/insights#ranking" className="relative mt-auto inline-flex items-center gap-0.5 pt-4 text-xs text-accent-bright hover:text-white">
        How it&apos;s scored <ChevronRight className="size-3.5" aria-hidden />
      </Link>
    </Card>
  );
}

const TONE: Record<DashboardAlert["tone"], { icon: typeof Info; cls: string; bg: string }> = {
  good: { icon: Sparkles, cls: "text-green", bg: "bg-green/10" },
  warn: { icon: CircleAlert, cls: "text-gold", bg: "bg-gold/10" },
  info: { icon: Info, cls: "text-accent-bright", bg: "bg-accent/15" },
};

export function AlertsCard() {
  const a = useResource(loadAlerts);
  if (a.status === "loading") return <Skeleton className="h-64" />;
  const list = a.data ?? [];
  return (
    <Card className="flex flex-col">
      <SectionHeader title="Needs a look" action={list.length > 0 ? <span className="flex size-6 items-center justify-center rounded-full bg-white/8 text-[11px] tabular-nums text-white">{list.length}</span> : undefined} />
      {list.length === 0 ? (
        <p className="mt-4 flex flex-1 flex-col items-center justify-center gap-2 py-6 text-sm text-muted">
          <CheckCircle2 className="size-6 text-green" aria-hidden />
          All clear
        </p>
      ) : (
        <ul className="-mx-2 mt-3 space-y-1">
          {list.slice(0, 4).map((al) => {
            const t = TONE[al.tone];
            const body = (
              <span className="flex items-center gap-3 rounded-xl px-2 py-2">
                <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", t.bg)}>
                  <t.icon className={cn("size-4", t.cls)} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-white">{al.title}</span>
                  {al.detail && <span className="block truncate text-xs text-muted">{al.detail}</span>}
                </span>
                {al.href && <ChevronRight className="size-4 shrink-0 text-dim" aria-hidden />}
              </span>
            );
            return <li key={al.id}>{al.href ? <Link href={al.href} className="block rounded-xl transition-colors hover:bg-white/4">{body}</Link> : body}</li>;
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
    <section className="space-y-3">
      <SectionHeader title="Tried on, not clicked" hint="Last 30 days" />
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {m.data.slice(0, 3).map((p) => (
          <li key={p.id} className="card-violet flex items-center gap-3.5 rounded-(--radius-card) p-3">
            <span className="relative block aspect-3/4 w-16 shrink-0 overflow-hidden rounded-xl bg-white/5 ring-1 ring-white/10">
              {p.image ? <Photo src={p.image} alt={p.title} className="object-top" /> : <Shirt className="absolute inset-0 m-auto size-5 text-muted" aria-hidden />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-white">{p.title}</p>
              <p className="mt-0.5 text-xs tabular-nums text-muted">
                {p.drapes.toLocaleString("en-IN")} try-ons · {p.clicks} clicks ({p.clickRate.toFixed(1)}%)
              </p>
              <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-gold/10 px-2 py-0.5 text-[11px] text-gold">
                <CircleAlert className="size-3" aria-hidden />
                {p.reason}
              </p>
            </div>
            {p.price > 0 && <span className="self-start text-xs tabular-nums text-subtle">{formatRupee(p.price)}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
