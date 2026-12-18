"use client";

import { useState, type FormEvent } from "react";
import { Award, Eye, Gavel } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { ActionButton, Notice, Tabs } from "@/components/ui/Controls";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthProvider";
import { cn, formatRupee } from "@/lib/utils";
import { brandApi } from "../api";
import { BrandPage } from "../BrandPage";
import { useReadyPanel } from "../BrandPanelProvider";
import type { BidSlot } from "../types";
import { errorMessage, useResource } from "../useResource";
import { cleanTitle, Countdown, MEDAL, pad2, roundName, StatusPill } from "./parts";
import { SHOW_SAMPLES, sampleSlots, sampleWinners } from "./sample";
import { WinnersBoard } from "./WinnersSection";
import { WinsSection } from "./WinsSection";

const loadSlots = brandApi.slots;
const loadWinners = brandApi.bidWinners;
/** Fallback if the server does not say what the least bid is. */
const MIN_BID = 1000;
const nextMin = (s: BidSlot) => s.minimumBid ?? Math.max(MIN_BID, s.currentHighestBid + 1);
const QUICK_ADD = [1000, 5000, 10000];

type Tab = "live" | "winners";

export function BiddingView() {
  const slots = useResource(loadSlots);
  const winners = useResource(loadWinners);
  const { brand } = useReadyPanel();
  const approved = brand.status === "ACTIVE";
  const [tab, setTab] = useState<Tab>("live");
  const [selected, setSelected] = useState<BidSlot | null>(null);
  const [notice, setNotice] = useState("");

  // Development only: with nothing from the API, preview the page with sample data.
  const previewSlots = SHOW_SAMPLES && slots.status === "ready" && (slots.data ?? []).length === 0;
  const list = previewSlots ? sampleSlots() : slots.data ?? [];
  const previewWinners = SHOW_SAMPLES && winners.status !== "loading" && !winners.data?.period;
  const board = previewWinners ? sampleWinners({ name: brand.name, logoUrl: brand.logo }) : winners.data ?? null;
  const preview = previewSlots || previewWinners;

  const round = list[0];
  const leading = list.filter((s) => s.status === "winning").length;
  const outbid = list.filter((s) => s.status === "outbid").length;
  const featured = list.filter((s) => s.rankPosition <= 3);
  const rest = list.filter((s) => s.rankPosition > 3);
  const top = list.reduce<BidSlot | null>((best, s) => (s.currentHighestBid > (best?.currentHighestBid ?? 0) ? s : best), null);
  const topBid = top ? { amount: top.currentHighestBid, label: `Spot #${top.rankPosition}${top.category ? ` · ${top.category}` : ""}` } : null;

  const bid = (slot: BidSlot) => {
    setNotice("");
    setSelected(slot);
  };

  return (
    <BrandPage
      head={
        <>
          <header className="relative space-y-5">
            <div aria-hidden className="dark-only pointer-events-none absolute -top-24 left-1/2 h-64 w-[min(720px,100%)] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(214,31,255,0.16),rgba(102,69,235,0.14)_45%,transparent_70%)] blur-2xl" />
            <div className="relative">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-subtle">Runway auction</p>
              <h1 className="chrome mt-2 text-h2 font-medium">Own the runway</h1>
              <p className="mt-2 max-w-130 text-sm text-muted sm:text-body">
                {round ? `${list.length} spots on Discover for ${roundName(round.period)}.` : "10 spots on Discover, every month."} Highest bid takes each one.
              </p>
            </div>
            <div className="relative">
              {round?.endsAt ? (
                <Countdown endsAt={round.endsAt} topBid={topBid} />
              ) : slots.status === "ready" ? (
                <div className="card-violet rounded-(--radius-panel) px-5 py-4 text-sm text-subtle">Bidding is closed. The next round opens at midnight on the 1st.</div>
              ) : null}
            </div>
          </header>

          {!approved && <Notice tone="info">Your brand is still being reviewed. You can look around now and bid once you are approved.</Notice>}
          {notice && <Notice tone="success">{notice}</Notice>}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Tabs
              label="Auction view"
              value={tab}
              onChange={setTab}
              options={[
                { id: "live", label: "Live auction" },
                { id: "winners", label: board?.period ? `${roundName(board.period).split(" ")[0]} winners` : "Winners" },
              ]}
            />
            <div className="flex items-center gap-2">
              {preview && <Badge tone="warning">Sample data</Badge>}
              {tab === "live" && leading + outbid > 0 && (
                <p className="glass-pill flex h-9 items-center gap-3 rounded-full px-4 text-xs text-subtle">
                  <span className="flex items-center gap-1.5">
                    <span className="size-1.5 rounded-full bg-green" aria-hidden />
                    {leading} leading
                  </span>
                  {outbid > 0 && (
                    <span className="flex items-center gap-1.5">
                      <span className="size-1.5 rounded-full bg-gold" aria-hidden />
                      {outbid} outbid
                    </span>
                  )}
                </p>
              )}
            </div>
          </div>
        </>
      }
    >
      <WinsSection />

      {tab === "winners" ? (
        winners.status === "loading" ? <Skeleton className="h-80" /> : <WinnersBoard data={board} />
      ) : slots.status === "loading" ? (
        <div className="space-y-4" aria-busy>
          <div className="grid gap-4 md:grid-cols-3">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-72" />
            ))}
          </div>
          <Skeleton className="h-64" />
        </div>
      ) : slots.status === "error" ? (
        <ErrorState message={slots.error} onRetry={slots.reload} className="py-16" />
      ) : list.length === 0 ? (
        <EmptyState icon={Award} title="Bidding is closed" description="This month's winners are in. Bidding for the next month opens at midnight on the 1st." className="py-16" />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            {featured.map((s) => (
              <FeaturedLot key={s.rankPosition} slot={s} approved={approved} onBid={() => bid(s)} />
            ))}
          </div>
          {rest.length > 0 && (
            <ul className="card-violet divide-y divide-white/6 overflow-hidden rounded-(--radius-panel)">
              {rest.map((s) => (
                <LotRow key={s.rankPosition} slot={s} approved={approved} onBid={() => bid(s)} />
              ))}
            </ul>
          )}
        </div>
      )}

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected ? `Bid for #${selected.rankPosition}` : "Place a bid"}>
        {selected && (
          <BidForm
            key={selected.rankPosition}
            slot={selected}
            preview={previewSlots}
            onPlaced={(slot, message) => {
              slots.setData((prev) => (prev ?? []).map((s) => (s.rankPosition === slot.rankPosition ? { ...s, ...slot } : s)));
              setNotice(message);
              setSelected(null);
            }}
            onCancel={() => setSelected(null)}
          />
        )}
      </Modal>
    </BrandPage>
  );
}

/** What the top-bid figure means: the current leader, or the starting price when nobody has bid. */
function TopBid({ slot, large }: { slot: BidSlot; large?: boolean }) {
  const hasBids = slot.currentHighestBid > 0;
  return (
    <div>
      <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-muted">{hasBids ? "Top bid" : "Starts at"}</p>
      <p className={cn("font-medium tabular-nums", large ? "mt-1 text-[26px] leading-none" : "text-sm", hasBids ? "text-white" : "text-subtle")}>{formatRupee(hasBids ? slot.currentHighestBid : nextMin(slot))}</p>
    </div>
  );
}

function BidButton({ slot, approved, onBid, className }: { slot: BidSlot; approved: boolean; onBid: () => void; className?: string }) {
  const leading = slot.status === "winning";
  return (
    <ActionButton variant={leading ? "ghost" : "primary"} disabled={!approved} title={approved ? undefined : "Available once your brand is approved"} onClick={onBid} className={className}>
      <Gavel className="size-4" aria-hidden />
      {leading ? "Raise bid" : "Place bid"}
    </ActionButton>
  );
}

/** Positions 1–3: a card each, with a big rank, the top bid and the button. */
function FeaturedLot({ slot, approved, onBid }: { slot: BidSlot; approved: boolean; onBid: () => void }) {
  const m = MEDAL[slot.rankPosition];
  return (
    <article className={cn("relative flex flex-col overflow-hidden rounded-(--radius-panel) p-5 sm:p-6", slot.rankPosition === 1 ? "card-violet-strong" : "card-violet")}>
      <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full blur-3xl" style={{ background: `radial-gradient(circle, ${m.glow}, transparent 70%)` }} />
      <div className="relative flex items-start justify-between gap-3">
        <span className={cn("text-[56px] font-semibold leading-none tracking-tight tabular-nums", m.text)}>{pad2(slot.rankPosition)}</span>
        <StatusPill status={slot.status} />
      </div>
      <h3 className="relative mt-5 text-base font-medium text-white">{cleanTitle(slot.title, slot.rankPosition)}</h3>
      <p className="relative mt-1 line-clamp-1 text-xs text-muted">{slot.category}</p>
      <div className="relative mt-5 flex items-end justify-between gap-3 border-t border-white/8 pt-4">
        <TopBid slot={slot} large />
        {slot.impressionsEstimate && (
          <p className="flex items-center gap-1.5 text-xs text-subtle">
            <Eye className="size-3.5 text-muted" aria-hidden />
            {slot.impressionsEstimate}
          </p>
        )}
      </div>
      <BidButton slot={slot} approved={approved} onBid={onBid} className="relative mt-5 w-full" />
    </article>
  );
}

/** Positions 4–10: one slim row each. */
function LotRow({ slot, approved, onBid }: { slot: BidSlot; approved: boolean; onBid: () => void }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-white/2 sm:gap-4 sm:px-5">
      <span className="keycap flex size-10 shrink-0 items-center justify-center rounded-xl text-sm font-medium tabular-nums text-white">{pad2(slot.rankPosition)}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">{cleanTitle(slot.title, slot.rankPosition)}</p>
        <p className="mt-0.5 flex items-center gap-2 truncate text-xs text-muted">
          {slot.impressionsEstimate ? (
            <>
              <Eye className="size-3 shrink-0" aria-hidden />
              {slot.impressionsEstimate}
            </>
          ) : (
            slot.category
          )}
        </p>
      </div>
      <StatusPill status={slot.status} className="hidden sm:inline-flex" />
      <div className="w-24 text-right sm:w-28">
        <TopBid slot={slot} />
      </div>
      <ActionButton variant={slot.status === "winning" ? "ghost" : "primary"} disabled={!approved} onClick={onBid} className="h-9 px-4" aria-label={`${slot.status === "winning" ? "Raise bid" : "Place bid"} for position ${slot.rankPosition}`}>
        <Gavel className="size-3.5" aria-hidden />
        <span className="hidden sm:inline">{slot.status === "winning" ? "Raise" : "Bid"}</span>
      </ActionButton>
    </li>
  );
}

function BidForm({ slot, preview, onPlaced, onCancel }: { slot: BidSlot; preview: boolean; onPlaced: (slot: BidSlot, message: string) => void; onCancel: () => void }) {
  const { token } = useAuth();
  const least = nextMin(slot);
  const [amount, setAmount] = useState(String(slot.currentHighestBid > 0 ? slot.currentHighestBid + 1000 : least));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const value = Number(amount);
    if (!Number.isFinite(value) || value < least) {
      return setError(slot.currentHighestBid > 0 ? `Bid more than the top bid of ${formatRupee(slot.currentHighestBid)}.` : `The starting bid is ${formatRupee(least)}.`);
    }
    if (preview) return setError("This is sample data, so the bid wasn't sent. Restart the backend to bid for real.");
    setBusy(true);
    setError("");
    try {
      const res = await brandApi.placeBid(token, slot.rankPosition, value);
      onPlaced(res.slot, res.message || `Bid of ${formatRupee(value)} placed.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div className="-mt-1 flex items-center gap-3.5 rounded-2xl bg-white/3 p-3.5 ring-1 ring-white/8">
        <span className={cn("keycap flex size-11 shrink-0 items-center justify-center rounded-xl text-base font-semibold tabular-nums", MEDAL[slot.rankPosition]?.text ?? "text-white")}>{pad2(slot.rankPosition)}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-white">{cleanTitle(slot.title, slot.rankPosition)}</p>
          <p className="truncate text-xs text-muted">{roundName(slot.period)}</p>
        </div>
        <TopBid slot={slot} />
      </div>

      {error && <Notice tone="error">{error}</Notice>}

      <div>
        <label htmlFor="bid-amount" className="text-xs font-medium uppercase tracking-[0.08em] text-muted">
          Your bid
        </label>
        <div className="relative mt-2">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-2xl text-muted">₹</span>
          <input
            id="bid-amount"
            type="number"
            inputMode="numeric"
            autoFocus
            min={least}
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              setError("");
            }}
            className="h-16 w-full rounded-2xl border border-white/10 bg-control pl-10 pr-4 text-3xl font-medium tabular-nums text-white outline-none transition hover:border-white/20 focus:border-accent-bright/70 focus:ring-4 focus:ring-accent/20"
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_ADD.map((inc) => (
            <button
              key={inc}
              type="button"
              onClick={() => setAmount(String((Number(amount) || least - 1) + inc))}
              className="h-8 rounded-full border border-white/12 px-3.5 text-xs text-subtle transition-colors hover:border-white/25 hover:text-white"
            >
              +{formatRupee(inc)}
            </button>
          ))}
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-1">
        <ActionButton variant="ghost" onClick={onCancel}>
          Cancel
        </ActionButton>
        <ActionButton type="submit" loading={busy}>
          <Gavel className="size-4" aria-hidden />
          Confirm bid
        </ActionButton>
      </div>
    </form>
  );
}
