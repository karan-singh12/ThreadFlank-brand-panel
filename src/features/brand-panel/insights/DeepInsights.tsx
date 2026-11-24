"use client";

import { useCallback } from "react";
import { Card, SectionHeader } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/EmptyState";
import { Photo } from "@/components/ui/Photo";
import { cn, formatCompactNumber } from "@/lib/utils";
import { brandApi } from "../api";
import { useResource } from "../useResource";
import type { RankPart } from "../types";

const PART_LABEL: Record<RankPart, string> = { drapes: "Try-ons ×4", saves: "Saves ×3", shares: "Shares ×3", clicks: "Buy clicks ×2", views: "Views ×0.1", launches: "New launches ×5" };
const loadRanking = brandApi.ranking;

const Growth = ({ v }: { v: number | null }) => (v == null ? <span className="text-muted">new</span> : <span className={v >= 0 ? "text-green" : "text-[#f6c453]"}>{v >= 0 ? `+${v}%` : `${v}%`}</span>);

function Bars({ rows }: { rows: { label: string; share: number }[] }) {
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="flex justify-between text-xs">
            <span className="text-white">{r.label}</span>
            <span className="tabular-nums text-muted">{r.share}%</span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.06]" role="presentation">
            <div className="h-full rounded-full bg-gradient-to-r from-accent to-accent-bright" style={{ width: `${Math.max(2, r.share)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Where this month's score came from, part by part, and what would raise it. */
export function RankingBreakdown() {
  const r = useResource(loadRanking);
  if (r.status === "loading") return <Skeleton className="h-56" />;
  if (!r.data) return null;
  const b = r.data.breakdown;
  return (
    <section id="ranking" aria-label="Ranking breakdown" className="scroll-mt-28 space-y-4">
      <SectionHeader title="Your monthly score" hint={r.data.rank ? `#${r.data.rank} of ${r.data.of} this month · paid placement never counts` : "Not ranked yet this month · paid placement never counts"} />
      <Card className="space-y-4">
        <table className="w-full text-sm">
          <tbody>
            {(Object.keys(PART_LABEL) as RankPart[]).map((k) => (
              <tr key={k} className="border-b border-white/5 last:border-0">
                <td className="py-2 text-subtle">{PART_LABEL[k]}</td>
                <td className="py-2 text-right tabular-nums text-muted">{b.parts[k].count.toLocaleString("en-IN")}</td>
                <td className="py-2 text-right tabular-nums text-white">{b.parts[k].points.toLocaleString("en-IN")} pts</td>
              </tr>
            ))}
            {b.catalogFactor < 1 && (
              <tr>
                <td className="py-2 text-subtle">Catalog size adjustment ({b.livePieces} live pieces)</td>
                <td />
                <td className="py-2 text-right tabular-nums text-white">×{b.catalogFactor}</td>
              </tr>
            )}
            <tr className="border-t border-white/10">
              <td className="py-2 font-medium text-white">Score</td>
              <td />
              <td className="py-2 text-right text-lg font-medium tabular-nums text-white">{b.score.toLocaleString("en-IN")}</td>
            </tr>
          </tbody>
        </table>
        <p className="text-[11px] text-muted">A shopper&apos;s repeat actions on the same piece count once a day, and new or signed-out accounts count half, so the score can&apos;t be inflated.</p>
        {r.data.tips.length > 0 && (
          <ul className="list-disc space-y-1 pl-5 text-xs text-subtle">
            {r.data.tips.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}

/** Conversion by piece, occasion demand, wardrobe gaps, trends, audience, benchmark and search terms. */
export function DeepInsights({ days }: { days: number }) {
  const load = useCallback((token: string, signal: AbortSignal) => brandApi.deepInsights(token, days, signal), [days]);
  const r = useResource(load);
  if (r.status === "loading") return <Skeleton className="h-96" />;
  if (!r.data) return <ErrorState message={r.error} onRetry={r.reload} />;
  const d = r.data;

  return (
    <div className="space-y-10">
      <section aria-label="Try-on to buy click" className="space-y-4">
        <SectionHeader title="Try-on vs buy click, by piece" hint="Lots of try-ons but few clicks usually means price, sizes or the first photo." />
        <Card className="overflow-x-auto p-0">
          {d.conversion.length === 0 ? (
            <p className="p-5 text-sm text-muted">No try-ons in this period yet.</p>
          ) : (
            <table className="w-full min-w-[560px] text-sm">
              <thead className="text-[11px] uppercase tracking-[0.08em] text-muted">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Piece</th>
                  <th className="px-4 py-3 text-right font-medium">Views</th>
                  <th className="px-4 py-3 text-right font-medium">Try-ons</th>
                  <th className="px-4 py-3 text-right font-medium">Buy clicks</th>
                  <th className="px-4 py-3 text-right font-medium">Rate</th>
                </tr>
              </thead>
              <tbody>
                {d.conversion.map((p) => (
                  <tr key={p.id} className="border-t border-white/5">
                    <td className="px-4 py-2">
                      <span className="flex items-center gap-3">
                        <span className="relative size-9 shrink-0 overflow-hidden rounded-lg bg-white/5">{p.image && <Photo src={p.image} alt="" className="object-top" />}</span>
                        <span className="truncate text-white">{p.title}</span>
                      </span>
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums text-subtle">{formatCompactNumber(p.views)}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-white">{formatCompactNumber(p.drapes)}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-white">{formatCompactNumber(p.clicks)}</td>
                    <td className={cn("px-4 py-2 text-right tabular-nums", p.clickRate != null && p.clickRate < 3 && p.drapes >= 10 ? "text-[#f6c453]" : "text-subtle")}>{p.clickRate == null ? "—" : `${p.clickRate}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-label="Occasion demand" className="space-y-4">
          <SectionHeader title="Occasion demand" hint="Across ThreadFlank: try-ons and saves this week against last" />
          <Card>
            {d.occasions.length === 0 ? (
              <p className="text-sm text-muted">Not enough occasion-tagged activity yet.</p>
            ) : (
              <ul className="divide-y divide-white/5">
                {d.occasions.map((o) => (
                  <li key={o.occasion} className="py-2.5">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="text-white">{o.occasion}</span>
                      <span className="text-xs tabular-nums">
                        {formatCompactNumber(o.thisWeek)} · <Growth v={o.growth} />
                      </span>
                    </div>
                    <p className="text-xs text-muted">{[o.topPriceBand && `Most at ${o.topPriceBand}`, o.topColours.length > 0 && o.topColours.join(", ")].filter(Boolean).join(" · ")}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>

        <section aria-label="Wardrobe gaps" className="space-y-4">
          <SectionHeader title="What wardrobes are missing" hint="From shoppers' occasion planning, anonymous, last 30 days" />
          <Card>
            {d.gaps.length === 0 ? (
              <p className="text-sm text-muted">Not enough planning data yet. This fills in as shoppers plan their occasions.</p>
            ) : (
              <ul className="divide-y divide-white/5">
                {d.gaps.map((g) => (
                  <li key={`${g.occasion}-${g.item}`} className="flex items-baseline justify-between gap-2 py-2 text-sm">
                    <span className="min-w-0">
                      <span className="text-white">{g.item}</span> <span className="text-xs text-muted">for {g.occasion}</span>
                    </span>
                    <span className="text-xs tabular-nums text-muted">{g.mentions}×</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>

        <section aria-label="Trends" className="space-y-4">
          <SectionHeader title="Trending this week" hint="Across ThreadFlank: what shoppers try on, against last week" />
          <Card className="grid gap-6 sm:grid-cols-2">
            {(["colours", "categories"] as const).map((k) => (
              <div key={k}>
                <p className="mb-2 text-[11px] uppercase tracking-[0.08em] text-muted">{k === "colours" ? "Colours" : "Categories"}</p>
                {d.trends[k].length === 0 ? (
                  <p className="text-xs text-muted">Not enough yet.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {d.trends[k].slice(0, 6).map((t) => (
                      <li key={t.label} className="flex justify-between text-sm">
                        <span className="text-white">{t.label}</span>
                        <span className="text-xs tabular-nums">
                          <Growth v={t.growth} />
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </Card>
        </section>

        <section aria-label="Audience" className="space-y-4">
          <SectionHeader title="Your audience" hint="Shoppers who tried on, saved, shared or followed, last 90 days. Aggregate only." />
          <Card>
            {!d.audience.enough ? (
              <p className="text-sm text-muted">
                This shows once at least {d.audience.needed} shoppers have engaged ({d.audience.total} so far), so no one can be singled out.
              </p>
            ) : (
              <div className="grid gap-5 sm:grid-cols-3">
                <div>
                  <p className="mb-2 text-[11px] uppercase tracking-[0.08em] text-muted">City</p>
                  <Bars rows={d.audience.cities} />
                </div>
                <div>
                  <p className="mb-2 text-[11px] uppercase tracking-[0.08em] text-muted">Age</p>
                  <Bars rows={d.audience.ages} />
                </div>
                <div>
                  <p className="mb-2 text-[11px] uppercase tracking-[0.08em] text-muted">Gender</p>
                  <Bars rows={d.audience.genders} />
                </div>
              </div>
            )}
          </Card>
        </section>

        <section aria-label="Category benchmark" className="space-y-4">
          <SectionHeader title="Against your category" hint="Try-ons per live piece, last 30 days, versus other brands" />
          <Card>
            {d.benchmark.length === 0 ? (
              <p className="text-sm text-muted">Add live pieces to compare.</p>
            ) : (
              <ul className="divide-y divide-white/5">
                {d.benchmark.map((b) => (
                  <li key={b.category} className="flex items-baseline justify-between gap-2 py-2 text-sm">
                    <span className="text-white">{b.category}</span>
                    <span className="text-xs tabular-nums text-muted">
                      You {b.mine} · others {b.average ?? "—"}
                      {b.vsAverage != null && (
                        <>
                          {" · "}
                          <Growth v={b.vsAverage} />
                        </>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>

        <section aria-label="Search terms" className="space-y-4">
          <SectionHeader title="Searches that led to you" hint="What shoppers typed before opening your store" />
          <Card>
            {d.searches.length === 0 ? (
              <p className="text-sm text-muted">No repeat searches yet.</p>
            ) : (
              <ul className="flex flex-wrap gap-2">
                {d.searches.map((s) => (
                  <li key={s.term} className="rounded-full bg-white/[0.05] px-3 py-1 text-xs text-white">
                    {s.term} <span className="tabular-nums text-muted">{s.visits}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>
      </div>
    </div>
  );
}
