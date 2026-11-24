"use client";

import { useCallback, useState } from "react";
import { CalendarDays, Flag, Heart, Megaphone, PartyPopper, Shirt } from "lucide-react";
import { ActionButton, Notice } from "@/components/ui/Controls";
import { Modal } from "@/components/ui/Modal";
import { Photo } from "@/components/ui/Photo";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { useAuth } from "@/features/auth/AuthProvider";
import { cn, formatCompactNumber, formatDate } from "@/lib/utils";
import { brandApi } from "../api";
import { BrandPageHeader } from "../BrandPageHeader";
import { errorMessage, useResource } from "../useResource";
import type { CalendarItem, Campaign } from "../types";
import { PinnedPicker } from "../store/PinnedPicker";

const MAX_PIECES = 24;
const loadCampaigns = brandApi.campaigns;
const loadCalendar = brandApi.campaignCalendar;

const STATUS: Record<Campaign["status"], { label: string; cls: string }> = {
  live: { label: "Running now", cls: "text-green" },
  upcoming: { label: "Coming up", cls: "text-accent-bright" },
  ended: { label: "Ended", cls: "text-muted" },
};

/** Platform campaigns to join with your pieces, a planning calendar, and how your entries did. */
export function CampaignsView() {
  const campaigns = useResource(loadCampaigns);
  const calendar = useResource(loadCalendar);
  const [editing, setEditing] = useState<Campaign | null>(null);
  const [reporting, setReporting] = useState<Campaign | null>(null);

  return (
    <div className="space-y-8 pb-16">
      <BrandPageHeader eyebrow="Campaigns" title="Occasions and campaigns" blurb="Join ThreadFlank's festive and wedding edits with your pieces, and plan ahead with the calendar. Pieces tagged with an occasion also show in shoppers' occasion planning." />

      <section aria-label="Campaigns" className="space-y-4">
        {campaigns.status === "loading" ? (
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-56" />
            <Skeleton className="h-56" />
          </div>
        ) : campaigns.status === "error" ? (
          <ErrorState message={campaigns.error} onRetry={campaigns.reload} />
        ) : (campaigns.data ?? []).length === 0 ? (
          <EmptyState icon={Megaphone} title="No campaigns right now" description="ThreadFlank runs edits around festivals and wedding seasons. When one opens, you can join it here with your pieces." />
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {campaigns.data!.map((c) => (
              <li key={c.id}>
                <CampaignCard c={c} onEdit={() => setEditing(c)} onReport={() => setReporting(c)} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Calendar" className="space-y-3">
        <h2 className="flex items-center gap-2 text-base font-medium text-white">
          <CalendarDays className="size-4 text-accent-bright" aria-hidden /> Plan ahead
        </h2>
        {calendar.status === "loading" ? <Skeleton className="h-40" /> : <CalendarList items={calendar.data ?? []} />}
      </section>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing ? `${editing.entry ? "Your pieces in" : "Join"} ${editing.name}` : ""}>
        {editing && (
          <EntryForm
            c={editing}
            onDone={() => {
              setEditing(null);
              campaigns.reload();
            }}
          />
        )}
      </Modal>
      <Modal open={Boolean(reporting)} onClose={() => setReporting(null)} title={reporting ? `${reporting.name}: your pieces` : ""}>
        {reporting && <CampaignReportView id={reporting.id} />}
      </Modal>
    </div>
  );
}

function CampaignCard({ c, onEdit, onReport }: { c: Campaign; onEdit: () => void; onReport: () => void }) {
  const st = STATUS[c.status];
  return (
    <article className="card-violet flex h-full flex-col overflow-hidden rounded-(--radius-panel)">
      <div className="relative h-32 bg-[#0b0c22]">
        {c.bannerUrl ? <Photo src={c.bannerUrl} alt="" /> : <PartyPopper className="absolute inset-0 m-auto size-8 text-muted" aria-hidden />}
        <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#0b0b1e] to-transparent" />
        <span className={cn("absolute left-3 top-3 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-medium backdrop-blur-md", st.cls)}>{st.label}</span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div>
          <h3 className="text-lg font-medium text-white">{c.name}</h3>
          <p className="text-xs text-muted">
            {formatDate(c.startsAt)} – {formatDate(c.endsAt)}
            {c.occasion ? ` · ${c.occasion}` : ""} · {c.brands} {c.brands === 1 ? "brand" : "brands"}
          </p>
          {c.description && <p className="mt-2 text-sm text-subtle">{c.description}</p>}
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-2">
          {c.entry && <span className="inline-flex items-center gap-1 text-xs text-green"><Flag className="size-3.5" aria-hidden /> You’re in with {c.entry.productIds.length} pieces</span>}
          <span className="flex-1" />
          {c.entry && c.status !== "upcoming" && (
            <ActionButton variant="ghost" onClick={onReport}>
              Report
            </ActionButton>
          )}
          {c.canJoin && <ActionButton variant={c.entry ? "ghost" : "primary"} onClick={onEdit}>{c.entry ? "Change pieces" : "Join"}</ActionButton>}
          {!c.canJoin && !c.entry && <span className="text-xs text-muted">Closed to new brands</span>}
        </div>
      </div>
    </article>
  );
}

function EntryForm({ c, onDone }: { c: Campaign; onDone: () => void }) {
  const { token } = useAuth();
  const [ids, setIds] = useState<string[]>(c.entry?.productIds ?? []);
  const [busy, setBusy] = useState<"" | "save" | "leave">("");
  const [error, setError] = useState("");
  const run = async (kind: "save" | "leave") => {
    if (!token) return;
    setBusy(kind);
    setError("");
    try {
      if (kind === "save") await brandApi.joinCampaign(token, c.id, ids);
      else await brandApi.leaveCampaign(token, c.id);
      onDone();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy("");
    }
  };
  return (
    <div className="space-y-4">
      <p className="text-sm text-subtle">
        Pick up to {MAX_PIECES} live pieces that fit {c.occasion ? `the ${c.occasion} edit` : "this campaign"}. They show on the campaign page while it runs{c.joinBy ? `; you can change them until ${formatDate(c.joinBy)}` : ""}.
      </p>
      {error && <Notice tone="error">{error}</Notice>}
      <PinnedPicker value={ids} onChange={setIds} max={MAX_PIECES} emptyText="No pieces picked yet." />
      <div className="flex flex-wrap justify-end gap-2 pt-2">
        {c.entry && c.status !== "ended" && (
          <ActionButton variant="danger" loading={busy === "leave"} onClick={() => void run("leave")}>
            Leave campaign
          </ActionButton>
        )}
        <span className="flex-1" />
        <ActionButton loading={busy === "save"} disabled={ids.length === 0} onClick={() => void run("save")}>
          {c.entry ? "Save pieces" : `Join with ${ids.length} ${ids.length === 1 ? "piece" : "pieces"}`}
        </ActionButton>
      </div>
    </div>
  );
}

function CampaignReportView({ id }: { id: string }) {
  const load = useCallback((token: string, signal: AbortSignal) => brandApi.campaignReport(token, id, signal), [id]);
  const r = useResource(load);
  if (r.status === "loading") return <Skeleton className="h-48" />;
  if (!r.data) return <ErrorState message={r.error} onRetry={r.reload} />;
  const d = r.data;
  const stats: [string, number][] = [
    ["Views", d.totals.views],
    ["Try-ons", d.totals.drapes],
    ["Saves", d.totals.saves],
    ["Shares", d.totals.shares],
    ["Buy clicks", d.totals.clicks],
  ];
  return (
    <div className="space-y-4">
      <p className="text-xs text-muted">
        {formatDate(d.startsAt)} – {formatDate(d.endsAt)}
        {d.status === "live" ? " · still running, so far" : ""} · {d.pieces} pieces
      </p>
      <dl className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {stats.map(([k, v]) => (
          <div key={k} className="rounded-xl bg-white/[0.04] p-3">
            <dt className="text-[11px] text-muted">{k}</dt>
            <dd className="text-lg font-medium tabular-nums text-white">{formatCompactNumber(v)}</dd>
          </div>
        ))}
      </dl>
      <ul className="divide-y divide-white/5">
        {d.byPiece.map((p) => (
          <li key={p.id} className="flex items-center gap-3 py-2">
            <span className="relative size-10 shrink-0 overflow-hidden rounded-lg bg-white/5">{p.image ? <Photo src={p.image} alt="" className="object-top" /> : <Shirt className="absolute inset-0 m-auto size-4 text-muted" aria-hidden />}</span>
            <span className="min-w-0 flex-1 truncate text-sm text-white">{p.title}</span>
            <span className="text-xs tabular-nums text-muted">
              {p.drapes} try-ons · {p.clicks} clicks
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const ICON: Record<CalendarItem["kind"], typeof Heart> = { festival: PartyPopper, wedding_season: Heart, campaign: Megaphone };

function CalendarList({ items }: { items: CalendarItem[] }) {
  if (items.length === 0) return <p className="text-sm text-muted">Nothing on the calendar yet.</p>;
  const months = new Map<string, CalendarItem[]>();
  for (const it of items) {
    const key = it.start.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), it]);
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {[...months.entries()].slice(0, 9).map(([m, list]) => (
        <div key={m} className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
          <p className="text-[11px] uppercase tracking-[0.12em] text-accent-bright">{new Date(`${m}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</p>
          <ul className="mt-2 space-y-2">
            {list.map((it) => {
              const Icon = ICON[it.kind];
              const day = new Date(`${it.start}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
              return (
                <li key={`${it.kind}-${it.id}`} className="flex gap-2.5 text-sm">
                  <Icon className={cn("mt-0.5 size-4 shrink-0", it.kind === "campaign" ? "text-accent-bright" : "text-muted")} aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-white">{it.name}</span>
                    <span className="block text-xs text-muted">
                      {it.approximate ? "Around " : ""}
                      {day}
                      {it.end ? ` – ${new Date(`${it.end}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}
                      {it.occasion ? ` · tag pieces “${it.occasion}”` : ""}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
