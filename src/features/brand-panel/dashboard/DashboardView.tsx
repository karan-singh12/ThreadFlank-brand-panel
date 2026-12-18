"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, BarChart3, Check, ChevronRight, Link2, Plus, ShieldCheck, Shirt, Sparkles, Trophy, Users } from "lucide-react";
import { Card, SectionHeader } from "@/components/ui/Card";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { FilterMenu } from "@/components/ui/FilterMenu";
import { Photo } from "@/components/ui/Photo";
import { Skeleton } from "@/components/ui/Skeleton";
import { Button } from "@/components/ui/Button";
import { cn, formatCompactNumber, formatRupee } from "@/lib/utils";
import { CONSUMER_SITE_URL } from "@/lib/seo";
import { brandApi } from "../api";
import { BrandAvatar } from "../BrandAvatar";
import { BrandPage } from "../BrandPage";
import { useReadyPanel } from "../BrandPanelProvider";
import { PERIODS } from "../periods";
import type { Metric, ProductItem, SeriesDay } from "../types";
import { useResource } from "../useResource";
import { AlertsCard, MissedCard, RankCard } from "./RankAndAlerts";
import { TrendChart } from "./TrendChart";

const loadTop = (token: string, signal: AbortSignal) => brandApi.catalogPage(token, { sort: "popular" }, { limit: 5, signal }).then((p) => p.items);

/** The measures the chart can show; each tile is also the chart's switch. */
const MEASURES = [
  { id: "views", label: "Store views", metric: "storeViews" },
  { id: "drapes", label: "Try-ons", metric: "totalDrapes" },
  { id: "saves", label: "Saves", metric: "saves" },
  { id: "clicks", label: "Buy clicks", metric: "clickOuts" },
] as const;
type Measure = (typeof MEASURES)[number]["id"];

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

export function DashboardView() {
  const { brand, products, facets } = useReadyPanel();
  const [days, setDays] = useState(30);
  const totalPieces = facets?.total ?? products.length;
  const hasRank = brand.currentRank > 0 && brand.totalBrands > 0;

  return (
    <BrandPage
      head={
        <header className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div aria-hidden className="dark-only pointer-events-none absolute -top-24 left-1/4 h-64 w-[min(720px,100%)] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(214,31,255,0.14),rgba(102,69,235,0.12)_45%,transparent_70%)] blur-2xl" />
          <div className="relative flex min-w-0 items-center gap-4">
            <BrandAvatar name={brand.name} src={brand.logo} className="size-16 text-xl ring-2 ring-white/10" />
            <div className="min-w-0">
              <p className="text-sm text-muted">{greeting()}</p>
              <h1 className="chrome flex items-center gap-2 truncate text-[28px] font-medium leading-tight tracking-[-0.02em] sm:text-[34px]">
                <span className="truncate">{brand.name}</span>
                {brand.verified && <ShieldCheck className="size-5 shrink-0 text-lavender-soft" aria-label="Verified" />}
              </h1>
              <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                {hasRank && <Chip icon={Trophy} tone="text-gold">#{brand.currentRank} of {brand.totalBrands}</Chip>}
                <Chip>{totalPieces.toLocaleString("en-IN")} garments</Chip>
                <Chip icon={Sparkles} tone="text-accent-bright">{brand.aiCredits} AI credits</Chip>
                <Chip icon={Users} tone="text-cyan">{formatCompactNumber(brand.followersCount)} followers</Chip>
              </div>
            </div>
          </div>
          <div className="relative flex flex-wrap items-center gap-2">
            <FilterMenu label="Period" value={String(days)} onChange={(v) => setDays(Number(v))} options={PERIODS} />
            <Button href="/catalog" size="sm" className="h-11 gap-1.5 text-sm">
              <Plus className="size-4" aria-hidden /> Add garment
            </Button>
          </div>
        </header>
      }
    >
      <Performance days={days} />

      <div className="grid gap-4 lg:grid-cols-3">
        <RankCard />
        <AlertsCard />
        <Occasions products={products} />
      </div>

      <TopGarments total={totalPieces} days={days} />
      <MissedCard />
    </BrandPage>
  );
}

function Chip({ icon: Icon, tone, children }: { icon?: typeof Trophy; tone?: string; children: React.ReactNode }) {
  return (
    <span className="glass-pill inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-subtle">
      {Icon && <Icon className={cn("size-3.5", tone)} aria-hidden />}
      <span className="tabular-nums">{children}</span>
    </span>
  );
}

/**
 * The next step when there is no data yet: shoppers only show up once they can find the store, so
 * copy its public link to share it.
 */
function ShareStoreButton() {
  const { brand } = useReadyPanel();
  const [copied, setCopied] = useState(false);
  const url = `${CONSUMER_SITE_URL}/brands/${brand.slug}`;
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard
          ?.writeText(url)
          .then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          })
          .catch(() => window.prompt("Copy your store link", url));
      }}
      className="btn-primary inline-flex h-10 items-center gap-2 rounded-full px-5 text-sm font-medium"
    >
      {copied ? <Check className="size-4" aria-hidden /> : <Link2 className="size-4" aria-hidden />}
      {copied ? "Link copied" : "Share your store link"}
    </button>
  );
}

function Change({ pct }: { pct?: number | null }) {
  // No earlier period to compare with: say so in words rather than a bare dash.
  if (pct == null) return <span className="text-xs text-muted">No earlier data</span>;
  const up = pct >= 0;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-medium tabular-nums", up ? "text-green" : "text-red-400")}>
      {up ? <ArrowUpRight className="size-3" aria-hidden /> : <ArrowDownRight className="size-3" aria-hidden />}
      {Math.abs(pct).toFixed(1)}%
    </span>
  );
}

/** Four measures that double as the chart's switch, the trend for the chosen one, and the funnel between them. */
function Performance({ days }: { days: number }) {
  const [measure, setMeasure] = useState<Measure>("drapes");
  const loadMetrics = useCallback((token: string, signal: AbortSignal) => brandApi.metrics(token, days, signal), [days]);
  const loadSeries = useCallback((token: string, signal: AbortSignal) => brandApi.series(token, days, signal), [days]);
  const metrics = useResource(loadMetrics);
  const series = useResource(loadSeries);
  const m = metrics.data;

  if (metrics.status === "loading") return <Skeleton className="h-[380px]" />;
  if (metrics.status === "error" || !m) return <ErrorState message={metrics.error} onRetry={metrics.reload} className="py-10" />;

  const value = (k: (typeof MEASURES)[number]["metric"]) => (m[k] as Metric | undefined)?.total ?? 0;
  if (MEASURES.every((x) => value(x.metric) === 0)) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No shopper activity yet"
        description="Views, try-ons and buy clicks show up once shoppers open your store. Share your store link to bring the first ones in."
        action={<ShareStoreButton />}
        className="py-14"
      />
    );
  }

  const chosen = MEASURES.find((x) => x.id === measure)!;
  const points = (series.data ?? []).map((d: SeriesDay) => ({ date: d.date, value: d[measure] }));
  // A chart of nothing but zeros is a flat line that says nothing; show a next step instead.
  const hasTrend = points.length > 1 && points.some((p) => p.value > 0);

  return (
    <Card strong className="space-y-6 p-4 sm:p-6">
      <div role="tablist" aria-label="Measure" className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {MEASURES.map((x, i) => {
          // The chosen tile is marked only while it drives a chart below; otherwise no tile looks selected.
          const on = x.id === measure && hasTrend;
          const prev = i > 0 ? value(MEASURES[i - 1].metric) : null;
          const rate = prev ? (value(x.metric) / prev) * 100 : null;
          return (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setMeasure(x.id)}
              className={cn(
                "relative rounded-2xl p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-bright sm:p-4",
                on ? "bg-white/[0.07] ring-1 ring-accent-bright/50 in-data-[theme=light]:bg-accent/[0.05]" : "ring-1 ring-white/6 hover:bg-white/[0.03]"
              )}
            >
              <span className="flex items-center justify-between gap-2 text-xs text-muted">
                {x.label}
                {rate != null && rate > 0 && (
                  <span className="hidden text-xs tabular-nums text-subtle sm:inline" title={`${rate.toFixed(1)}% of ${MEASURES[i - 1].label.toLowerCase()}`}>
                    {rate.toFixed(1)}%
                  </span>
                )}
              </span>
              <span className="mt-1.5 block text-[26px] font-medium leading-none tabular-nums text-white sm:text-[30px]">{formatCompactNumber(value(x.metric))}</span>
              <span className="mt-2 block">
                <Change pct={(m[x.metric] as Metric | undefined)?.changePct} />
              </span>
            </button>
          );
        })}
      </div>

      {series.status === "loading" ? (
        <Skeleton className="h-[200px]" />
      ) : hasTrend ? (
        <TrendChart points={points} label={chosen.label} />
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-white/12 px-6 py-10 text-center">
          <p className="text-sm text-white">No {chosen.label.toLowerCase()} in the last {days} days</p>
          <p className="max-w-[380px] text-xs text-muted">The trend draws itself once shoppers start coming in. Share your store link to get the first ones.</p>
          <ShareStoreButton />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-4 text-xs">
        <p className="text-muted">
          <span className="font-medium text-white tabular-nums">{m.conversionRate?.total ?? 0}%</span> of try-ons lead to a buy click
          <span className="ml-2 inline-block align-middle">
            <Change pct={m.conversionRate?.changePct} />
          </span>
        </p>
        <Link href="/insights" className="inline-flex items-center gap-1 text-accent-bright hover:text-white">
          Full insights <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </div>
    </Card>
  );
}

/** Occasion mix from the catalog's own tags, weighted by try-ons (or by garment count until there are any). */
function Occasions({ products }: { products: ProductItem[] }) {
  const byDrapes = products.some((p) => (p.drapesCount ?? 0) > 0);
  const counts = new Map<string, number>();
  for (const p of products) for (const occ of p.occasions ?? []) counts.set(occ, (counts.get(occ) ?? 0) + (byDrapes ? (p.drapesCount ?? 0) : 1));
  const entries = Array.from(counts.entries());
  const sum = entries.reduce((a, [, n]) => a + n, 0);
  const rows = entries.sort((a, b) => b[1] - a[1]).slice(0, 5);

  return (
    <Card className="space-y-4">
      <SectionHeader title="Occasions" hint={byDrapes ? "By try-ons" : "By garments"} />
      {rows.length === 0 || sum === 0 ? (
        <p className="text-sm text-muted">Tag garments with occasions to see the mix.</p>
      ) : (
        <ul className="space-y-3">
          {rows.map(([name, n]) => {
            const pct = Math.round((n / sum) * 100);
            return (
              <li key={name}>
                <div className="flex justify-between text-sm">
                  <span className="text-white">{name}</span>
                  <span className="tabular-nums text-muted">{pct}%</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/6" role="presentation">
                  <div className="h-full rounded-full bg-linear-to-r from-accent to-[#a48dff]" style={{ width: `${pct}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function TopGarments({ total, days }: { total: number; days: number }) {
  // Ranked by the server across the whole catalog. Shopper activity in the period comes first; a brand
  // with no activity yet sees its most tried-on pieces overall instead.
  const loadActive = useCallback((token: string, signal: AbortSignal) => brandApi.topPieces(token, days, signal), [days]);
  const active = useResource(loadActive);
  const fallback = useResource(loadTop);
  const hasActive = (active.data?.length ?? 0) > 0;
  const top = (
    hasActive
      ? active.data!.map((p) => ({ id: p.id, title: p.title, price: p.price, image: p.image, tryOns: p.drapes, saves: p.saves }))
      : (fallback.data ?? []).map((p) => ({ id: p.id, title: p.title, price: p.price, image: p.images?.[0] ?? "", tryOns: p.drapesCount ?? 0, saves: 0 }))
  ).slice(0, 5);
  // A ranking of pieces that nobody has tried on yet ranks nothing; wait for real data.
  const ranked = top.some((p) => p.tryOns > 0);

  return (
    <section className="space-y-3">
      <SectionHeader
        title="Top garments"
        hint={hasActive ? `Last ${days} days` : "Most tried on"}
        action={
          total > 0 ? (
            <Link href="/catalog" className="flex h-9 items-center gap-1 text-xs text-accent-bright hover:text-white">
              All {total.toLocaleString("en-IN")} <ChevronRight className="size-3.5" aria-hidden />
            </Link>
          ) : undefined
        }
      />
      {top.length === 0 ? (
        <EmptyState icon={Shirt} title="Your catalog is empty" description="Add garments so shoppers can try them on." action={<Button href="/catalog" size="sm">Add a garment</Button>} className="py-10" />
      ) : !ranked ? (
        <EmptyState
          icon={Shirt}
          title="No try-ons yet"
          description="Your most tried-on pieces are ranked here once shoppers drape them. Share your store link to get started."
          action={<ShareStoreButton />}
          className="py-10"
        />
      ) : (
        <ul className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-5 sm:overflow-visible sm:px-0">
          {top.map((p, i) => (
            <li key={p.id} className="w-[42%] shrink-0 snap-start sm:w-auto">
              <Link href="/catalog" className="group block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-bright">
                <span className="relative block aspect-3/4 overflow-hidden rounded-(--radius-card) bg-white/5 ring-1 ring-white/10">
                  {p.image ? (
                    <Photo src={p.image} alt={p.title} className="object-top transition-transform duration-500 group-hover:scale-[1.04]" />
                  ) : (
                    <Shirt className="absolute left-1/2 top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 text-muted" aria-hidden />
                  )}
                  <span aria-hidden className="absolute inset-0 bg-linear-to-t from-canvas/95 via-canvas/10 to-transparent" />
                  <span className={cn("absolute left-2.5 top-2.5 flex size-7 items-center justify-center rounded-full text-xs font-semibold backdrop-blur", i === 0 ? "bg-[#f6d77a] text-onyx" : "bg-black/50 text-white ring-1 ring-white/20")}>{i + 1}</span>
                  <span className="absolute inset-x-3 bottom-3">
                    <span className="block text-lg font-medium leading-none tabular-nums text-white">{formatCompactNumber(p.tryOns)}</span>
                    <span className="text-[11px] text-subtle">try-ons{p.saves > 0 ? ` · ${formatCompactNumber(p.saves)} saves` : ""}</span>
                  </span>
                </span>
                <span className="mt-2 block truncate text-sm text-white">{p.title}</span>
                <span className="block text-xs text-muted">{p.price ? formatRupee(p.price) : "Price not set"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
