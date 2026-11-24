"use client";

import { useCallback, useState } from "react";
import { Check, Copy, ExternalLink, Handshake, Search, UserRound } from "lucide-react";
import { ActionButton, Field, Notice, Segmented, SelectField, TextArea } from "@/components/ui/Controls";
import { Modal } from "@/components/ui/Modal";
import { Photo } from "@/components/ui/Photo";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { useAuth } from "@/features/auth/AuthProvider";
import { SHOPPER_APP_URL } from "@/lib/seo";
import { cn, formatCompactNumber, formatDate, formatRupee } from "@/lib/utils";
import { brandApi } from "../api";
import { BrandPageHeader } from "../BrandPageHeader";
import { errorMessage, useResource } from "../useResource";
import type { Collab, CollabKind, CollabStatus, CreatorCard } from "../types";
import { PinnedPicker } from "../store/PinnedPicker";
import { fieldClass } from "../catalog/styles";

const loadCollabs = brandApi.collabs;
const loadDrops = brandApi.drops;

const KIND: Record<CollabKind, string> = { DRAPE_LOOK: "Styled look", UNBOXING: "Unboxing", LAUNCH_PROMO: "Launch post" };
const STATUS: Record<CollabStatus, { label: string; cls: string }> = {
  PENDING: { label: "Waiting for reply", cls: "text-accent-bright" },
  ACCEPTED: { label: "Accepted", cls: "text-green" },
  DONE: { label: "Delivered", cls: "text-green" },
  DECLINED: { label: "Declined", cls: "text-muted" },
  CANCELLED: { label: "Called off", cls: "text-muted" },
};

/** Find verified stylists, send collab requests, and see what each collab's link brought in. */
export function CreatorsView() {
  const [q, setQ] = useState("");
  const [niche, setNiche] = useState("");
  const load = useCallback((token: string, signal: AbortSignal) => brandApi.creators(token, { q: q.trim(), niche }, signal), [q, niche]);
  const found = useResource(load);
  const collabs = useResource(loadCollabs);
  const [asking, setAsking] = useState<CreatorCard | null>(null);

  return (
    <div className="space-y-8 pb-16">
      <BrandPageHeader
        eyebrow="Creators"
        title="Creator collabs"
        blurb="Work with stylists ThreadFlank has verified: ask for a styled look, an unboxing or a launch post. Each collab gets its own link, so you can see the visits, try-ons, follows and buy clicks it brings. Fees are agreed and paid between you and the creator. Sending requests needs the Pro plan."
      />

      <section aria-label="Your collabs" className="space-y-3">
        <h2 className="text-base font-medium text-white">Your collabs</h2>
        {collabs.status === "loading" ? (
          <Skeleton className="h-32" />
        ) : collabs.status === "error" ? (
          <ErrorState message={collabs.error} onRetry={collabs.reload} />
        ) : (collabs.data ?? []).length === 0 ? (
          <p className="text-sm text-muted">No collabs yet. Pick a creator below to send your first request.</p>
        ) : (
          <ul className="grid gap-3 lg:grid-cols-2">
            {collabs.data!.map((c) => (
              <li key={c.id}>
                <CollabCard c={c} onChanged={() => { collabs.reload(); found.reload(); }} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Find creators" className="space-y-4">
        <h2 className="text-base font-medium text-white">Find creators</h2>
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, handle or bio" aria-label="Search creators" className={cn(fieldClass, "h-11 w-full pl-10")} />
        </div>
        {(found.data?.niches.length ?? 0) > 0 && (
          <Segmented label="Niche" value={niche} onChange={setNiche} options={[{ id: "", label: "All" }, ...found.data!.niches.map((n) => ({ id: n, label: n }))]} />
        )}
        {found.status === "loading" && !found.data ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
            <Skeleton className="h-44" />
          </div>
        ) : found.status === "error" ? (
          <ErrorState message={found.error} onRetry={found.reload} />
        ) : (found.data?.creators ?? []).length === 0 ? (
          <EmptyState icon={Handshake} title="No creators found" description="Creators are stylists ThreadFlank has verified. Try another search or niche." />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {found.data!.creators.map((c) => (
              <li key={c.id}>
                <CreatorTile c={c} onAsk={() => setAsking(c)} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal open={asking !== null} onClose={() => setAsking(null)} title={asking ? `Collab with ${asking.name}` : ""}>
        {asking && (
          <RequestForm
            key={asking.id}
            creator={asking}
            onDone={() => {
              setAsking(null);
              collabs.reload();
              found.reload();
            }}
          />
        )}
      </Modal>
    </div>
  );
}

function Avatar({ src, name }: { src: string | null; name: string }) {
  return (
    <span className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/10" aria-hidden>
      {src ? <Photo src={src} alt="" /> : <span className="text-sm font-medium text-white">{name.slice(0, 1).toUpperCase() || <UserRound className="size-4" />}</span>}
    </span>
  );
}

function CreatorTile({ c, onAsk }: { c: CreatorCard; onAsk: () => void }) {
  const open = c.myCollab === "PENDING" || c.myCollab === "ACCEPTED";
  return (
    <article className="card-violet flex h-full flex-col gap-3 rounded-(--radius-panel) p-4">
      <div className="flex items-center gap-3">
        <Avatar src={c.avatar} name={c.name} />
        <div className="min-w-0">
          <h3 className="truncate text-sm font-medium text-white">{c.name}</h3>
          <p className="truncate text-xs text-muted">{[c.username && `@${c.username}`, c.city].filter(Boolean).join(" · ") || "Verified stylist"}</p>
        </div>
      </div>
      {c.bio && <p className="line-clamp-2 text-xs text-subtle">{c.bio}</p>}
      {c.niches.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {c.niches.slice(0, 4).map((n) => (
            <li key={n} className="rounded-full border border-white/12 px-2 py-0.5 text-[11px] text-subtle">{n}</li>
          ))}
        </ul>
      )}
      <dl className="grid grid-cols-3 gap-2 text-center">
        {[
          ["Look opens", c.engagement],
          ["Looks", c.looks],
          ["Friends", c.friends],
        ].map(([k, v]) => (
          <div key={k as string} className="rounded-lg bg-white/[0.04] py-1.5">
            <dt className="text-[10px] text-muted">{k}</dt>
            <dd className="text-sm font-medium tabular-nums text-white">{formatCompactNumber(v as number)}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-auto flex items-center gap-2">
        {c.collabsDone > 0 && <span className="text-[11px] text-muted">{c.collabsDone} collabs done</span>}
        <span className="flex-1" />
        {c.portfolioUrl && (
          <a href={c.portfolioUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-xs text-subtle hover:text-white">
            Portfolio <ExternalLink className="size-3" aria-hidden />
          </a>
        )}
        <ActionButton className="h-9" variant={open ? "ghost" : "primary"} disabled={open} onClick={onAsk}>
          {open ? "Collab open" : "Ask to collab"}
        </ActionButton>
      </div>
    </article>
  );
}

function RequestForm({ creator, onDone }: { creator: CreatorCard; onDone: () => void }) {
  const { token } = useAuth();
  const drops = useResource(loadDrops);
  const [kind, setKind] = useState<CollabKind>("DRAPE_LOOK");
  const [brief, setBrief] = useState("");
  const [productIds, setProductIds] = useState<string[]>([]);
  const [dropId, setDropId] = useState("");
  const [fee, setFee] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const send = async () => {
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      await brandApi.requestCollab(token, {
        creatorId: creator.id,
        kind,
        brief: brief.trim(),
        ...(productIds.length ? { productIds } : {}),
        ...(dropId ? { dropId } : {}),
        ...(fee.trim() ? { fee: Number(fee) } : {}),
      });
      onDone();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <Segmented
        label="What you want"
        value={kind}
        onChange={setKind}
        options={(Object.keys(KIND) as CollabKind[]).map((k) => ({ id: k, label: KIND[k] }))}
      />
      <TextArea label="Brief" rows={4} maxLength={1000} placeholder="What should the look or post show? Any dates, hashtags or things to avoid?" value={brief} onChange={(e) => setBrief(e.target.value)} />
      <div className="space-y-2">
        <p className="text-sm text-white">Pieces to feature</p>
        <PinnedPicker value={productIds} onChange={setProductIds} max={12} emptyText="No pieces picked. The creator can choose from your store." />
      </div>
      <SelectField
        label={kind === "LAUNCH_PROMO" ? "Launch (needed)" : "Launch (optional)"}
        value={dropId}
        onChange={(e) => setDropId(e.target.value)}
        options={[{ value: "", label: drops.status === "loading" ? "Loading…" : "None" }, ...(drops.data ?? []).map((d) => ({ value: d.id, label: `${d.title} · ${formatDate(d.launchDate)}` }))]}
      />
      <Field label="Fee you're offering (₹, optional)" type="number" inputMode="numeric" min={0} value={fee} onChange={(e) => setFee(e.target.value)} hint="Shown to the creator only. You pay them directly." />
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex justify-end pt-2">
        <ActionButton loading={busy} disabled={brief.trim().length < 10 || (kind === "LAUNCH_PROMO" && !dropId)} onClick={() => void send()}>
          Send request
        </ActionButton>
      </div>
    </div>
  );
}

function CollabCard({ c, onChanged }: { c: Collab; onChanged: () => void }) {
  const { token } = useAuth();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const st = STATUS[c.status];
  const link = `${SHOPPER_APP_URL}${c.linkPath}`;
  const live = c.status === "ACCEPTED" || c.status === "DONE";

  const cancel = async () => {
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      await brandApi.cancelCollab(token, c.id);
      onChanged();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // The link is on screen to copy by hand.
    }
  };

  return (
    <article className="card-violet flex h-full flex-col gap-3 rounded-(--radius-panel) p-4">
      <div className="flex items-center gap-3">
        <Avatar src={c.creator.avatar} name={c.creator.name} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-medium text-white">{c.creator.name}</h3>
          <p className="text-xs text-muted">
            {KIND[c.kind]} · sent {formatDate(c.createdAt)}
            {c.fee != null ? ` · ${formatRupee(c.fee)}` : ""}
          </p>
        </div>
        <span className={cn("shrink-0 text-xs font-medium", st.cls)}>{st.label}</span>
      </div>
      <p className="line-clamp-2 text-xs text-subtle">{c.brief}</p>
      {live && (
        <div className="flex items-center gap-2 rounded-lg bg-white/[0.04] px-3 py-2">
          <span className="min-w-0 flex-1 truncate font-mono text-xs text-white">{link}</span>
          <button type="button" onClick={() => void copy()} aria-label="Copy tracking link" className="text-subtle hover:text-white">
            {copied ? <Check className="size-4 text-green" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          </button>
        </div>
      )}
      {c.stats && (
        <dl className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {(
            [
              ["Visits", c.stats.visits],
              ["Try-ons", c.stats.drapes],
              ["Follows", c.stats.follows],
              ["Buy clicks", c.stats.clicks],
              ["Look views", c.stats.lookViews],
              ["Signed in", c.stats.visitors],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="rounded-lg bg-white/[0.04] p-2 text-center">
              <dt className="text-[10px] text-muted">{k}</dt>
              <dd className="text-sm font-medium tabular-nums text-white">{formatCompactNumber(v)}</dd>
            </div>
          ))}
        </dl>
      )}
      {c.status === "DONE" && (c.deliverableUrl || c.creatorNote) && (
        <p className="text-xs text-subtle">
          {c.deliverableUrl && (
            <a href={c.deliverableUrl} target="_blank" rel="noopener noreferrer" className="mr-2 inline-flex items-center gap-1 text-accent-bright hover:underline">
              See the post <ExternalLink className="size-3" aria-hidden />
            </a>
          )}
          {c.creatorNote}
        </p>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      {(c.status === "PENDING" || c.status === "ACCEPTED") && (
        <div className="mt-auto flex justify-end">
          <ActionButton variant="danger" className="h-9" loading={busy} onClick={() => void cancel()}>
            Call off
          </ActionButton>
        </div>
      )}
      {c.stats && <p className="text-[11px] text-muted">Try-ons and follows count for signed-in shoppers in the week after they opened the link.</p>}
    </article>
  );
}
