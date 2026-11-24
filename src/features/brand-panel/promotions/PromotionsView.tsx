"use client";

import { useState } from "react";
import Link from "next/link";
import { Award, BadgePercent, Plus, Timer } from "lucide-react";
import { ActionButton, Field, Notice, Segmented } from "@/components/ui/Controls";
import { Modal } from "@/components/ui/Modal";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/EmptyState";
import { useAuth } from "@/features/auth/AuthProvider";
import { cn, formatCompactNumber, formatDate, formatRupee } from "@/lib/utils";
import { brandApi } from "../api";
import { BrandPageHeader } from "../BrandPageHeader";
import { errorMessage, useResource } from "../useResource";
import type { Offer, OfferInput, OfferKind, PromotionReport } from "../types";
import { PinnedPicker } from "../store/PinnedPicker";

const loadOffers = brandApi.offers;
const loadReport = brandApi.promotionReport;

const STATUS: Record<Offer["status"], { label: string; cls: string }> = {
  live: { label: "Running", cls: "text-green" },
  scheduled: { label: "Scheduled", cls: "text-accent-bright" },
  ended: { label: "Ended", cls: "text-muted" },
  off: { label: "Turned off", cls: "text-muted" },
};

/** Discount codes and flash sales on the store, and what sponsored slots and offers brought in. */
export function PromotionsView() {
  const offers = useResource(loadOffers);
  const report = useResource(loadReport);
  const [editing, setEditing] = useState<Offer | "new" | null>(null);
  const reloadAll = () => {
    offers.reload();
    report.reload();
  };

  return (
    <div className="space-y-8 pb-16">
      <BrandPageHeader
        eyebrow="Promotions"
        title="Offers and sponsored slots"
        blurb="Discount codes and flash sales show on your store and on the pieces they cover. Shoppers copy the code and use it on your site. Sponsored runway slots are won in Bidding; they are labelled Sponsored and never change your monthly ranking."
      />

      <section aria-label="Offers" className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-medium text-white">
            <BadgePercent className="size-4 text-accent-bright" aria-hidden /> Your offers
          </h2>
          <ActionButton onClick={() => setEditing("new")}>
            <Plus className="size-4" aria-hidden /> New offer
          </ActionButton>
        </div>
        {offers.status === "loading" ? (
          <div className="grid gap-3 md:grid-cols-2">
            <Skeleton className="h-36" />
            <Skeleton className="h-36" />
          </div>
        ) : offers.status === "error" ? (
          <ErrorState message={offers.error} onRetry={offers.reload} />
        ) : (offers.data ?? []).length === 0 ? (
          <EmptyState icon={BadgePercent} title="No offers yet" description="Add a discount code (like DIWALI20) or a flash sale with a countdown. It shows on your store while it runs." />
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {offers.data!.map((o) => (
              <li key={o.id}>
                <OfferCard o={o} onEdit={() => setEditing(o)} onChanged={reloadAll} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Report" className="space-y-3">
        <h2 className="flex items-center gap-2 text-base font-medium text-white">
          <Award className="size-4 text-accent-bright" aria-hidden /> What promotions brought in
        </h2>
        {report.status === "loading" ? <Skeleton className="h-48" /> : report.data ? <ReportView r={report.data} /> : <ErrorState message={report.error} onRetry={report.reload} />}
      </section>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === "new" ? "New offer" : editing ? `Edit ${editing.title}` : ""}>
        {editing !== null && (
          <OfferForm
            key={editing === "new" ? "new" : editing.id}
            offer={editing === "new" ? null : editing}
            onDone={() => {
              setEditing(null);
              reloadAll();
            }}
          />
        )}
      </Modal>
    </div>
  );
}

function OfferCard({ o, onEdit, onChanged }: { o: Offer; onEdit: () => void; onChanged: () => void }) {
  const { token } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const st = STATUS[o.status];
  const toggle = async () => {
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      await brandApi.updateOffer(token, o.id, { isActive: !o.isActive });
      onChanged();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <article className="card-violet flex h-full flex-col gap-3 rounded-(--radius-panel) p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={cn("text-[11px] font-medium uppercase tracking-[0.12em]", st.cls)}>
            {st.label} · {o.kind === "COUPON" ? "Discount code" : "Flash sale"}
          </p>
          <h3 className="mt-1 truncate text-lg font-medium text-white">{o.title}</h3>
          <p className="text-xs text-muted">
            {formatDate(o.startsAt, true)} – {formatDate(o.endsAt, true)}
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-accent/15 px-3 py-1 text-sm font-medium text-accent-bright">{o.label}</span>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-subtle">
        {o.code && <span className="rounded-md border border-dashed border-white/20 px-2 py-0.5 font-mono text-white">{o.code}</span>}
        <span>{o.productIds.length ? `${o.productIds.length} ${o.productIds.length === 1 ? "piece" : "pieces"}` : "Whole store"}</span>
        {o.code && <span>{formatCompactNumber(o.copies)} code copies</span>}
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      {o.status !== "ended" && (
        <div className="mt-auto flex flex-wrap justify-end gap-2">
          <ActionButton variant={o.isActive ? "danger" : "ghost"} loading={busy} onClick={() => void toggle()}>
            {o.isActive ? (o.status === "live" ? "End now" : "Turn off") : "Turn back on"}
          </ActionButton>
          <ActionButton variant="ghost" onClick={onEdit}>
            Edit
          </ActionButton>
        </div>
      )}
    </article>
  );
}

/** `datetime-local` wants local time without a zone. */
const toLocalInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

function OfferForm({ offer, onDone }: { offer: Offer | null; onDone: () => void }) {
  const { token } = useAuth();
  const [kind, setKind] = useState<OfferKind>(offer?.kind ?? "COUPON");
  const [title, setTitle] = useState(offer?.title ?? "");
  const [code, setCode] = useState(offer?.code ?? "");
  const [unit, setUnit] = useState<"percent" | "amount">(offer?.amountOff ? "amount" : "percent");
  const [value, setValue] = useState(String(offer?.percentOff ?? offer?.amountOff ?? ""));
  const [startsAt, setStartsAt] = useState(() => toLocalInput(offer ? new Date(offer.startsAt) : new Date()));
  const [endsAt, setEndsAt] = useState(() => toLocalInput(offer ? new Date(offer.endsAt) : new Date(Date.now() + 7 * 86_400_000)));
  const [productIds, setProductIds] = useState<string[]>(offer?.productIds ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    if (!token) return;
    const n = value.trim() ? Number(value) : null;
    const body: OfferInput = {
      kind,
      title: title.trim(),
      ...(kind === "COUPON" ? { code: code.trim() } : {}),
      percentOff: unit === "percent" ? n : null,
      amountOff: unit === "amount" ? n : null,
      productIds,
      startsAt: new Date(startsAt).toISOString(),
      endsAt: new Date(endsAt).toISOString(),
    };
    setBusy(true);
    setError("");
    try {
      if (offer) await brandApi.updateOffer(token, offer.id, body);
      else await brandApi.createOffer(token, body);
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
        label="Offer type"
        value={kind}
        onChange={setKind}
        options={[
          { id: "COUPON", label: "Discount code" },
          { id: "FLASH_SALE", label: "Flash sale" },
        ]}
      />
      <p className="text-xs text-muted">
        {kind === "COUPON" ? "Shoppers copy the code from your store and use it at checkout on your site." : "Shows a countdown on your store and the pieces it covers. A discount is optional."}
      </p>
      <Field label="Title" placeholder="Diwali sale" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />
      {kind === "COUPON" && <Field label="Code" placeholder="DIWALI20" value={code} maxLength={20} onChange={(e) => setCode(e.target.value.toUpperCase())} hint="It must already work at checkout on your own site." />}
      <div className="space-y-2">
        <Segmented
          label="Discount"
          value={unit}
          onChange={setUnit}
          options={[
            { id: "percent", label: "% off" },
            { id: "amount", label: "₹ off" },
          ]}
        />
        <Field
          label={unit === "percent" ? "Percent off" : "Rupees off"}
          type="number"
          inputMode="numeric"
          min={1}
          max={unit === "percent" ? 90 : undefined}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={unit === "percent" ? "20" : "500"}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Starts" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
        <Field label="Ends" type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
      </div>
      <div className="space-y-2">
        <p className="text-sm text-white">Pieces</p>
        <p className="text-xs text-muted">Leave empty to cover your whole store.</p>
        <PinnedPicker value={productIds} onChange={setProductIds} max={200} emptyText="Whole store." />
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex justify-end pt-2">
        <ActionButton loading={busy} disabled={!title.trim()} onClick={() => void save()}>
          {offer ? "Save offer" : "Create offer"}
        </ActionButton>
      </div>
    </div>
  );
}

function ReachCells({ views, drapes, clicks }: { views: number; drapes: number; clicks: number }) {
  return (
    <>
      <td className="px-3 py-2 text-right tabular-nums">{formatCompactNumber(views)}</td>
      <td className="px-3 py-2 text-right tabular-nums">{formatCompactNumber(drapes)}</td>
      <td className="px-3 py-2 text-right tabular-nums">{formatCompactNumber(clicks)}</td>
    </>
  );
}

function ReportTable({ first, second, children }: { first: string; second: string; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-white/10">
      <table className="w-full min-w-[560px] text-sm text-subtle">
        <thead className="text-left text-[11px] uppercase tracking-[0.1em] text-muted">
          <tr>
            <th className="px-3 py-2 font-medium">{first}</th>
            <th className="px-3 py-2 text-right font-medium">{second}</th>
            <th className="px-3 py-2 text-right font-medium">Views</th>
            <th className="px-3 py-2 text-right font-medium">Try-ons</th>
            <th className="px-3 py-2 text-right font-medium">Buy clicks</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">{children}</tbody>
      </table>
    </div>
  );
}

function ReportView({ r }: { r: PromotionReport }) {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-sm text-white">Sponsored runway slots</p>
          <p className="text-xs text-muted">
            Spent {formatRupee(r.totalSpend)} across {r.sponsored.length} won {r.sponsored.length === 1 ? "slot" : "slots"}
          </p>
        </div>
        {r.sponsored.length === 0 ? (
          <p className="text-sm text-muted">
            You haven’t won a sponsored slot yet.{" "}
            <Link href="/bidding" className="text-accent-bright hover:underline">
              Bid in the next auction
            </Link>
            .
          </p>
        ) : (
          <ReportTable first="Slot" second="Spend">
            {r.sponsored.map((s) => (
              <tr key={s.id}>
                <td className="px-3 py-2">
                  <span className="block text-white">{s.slot}</span>
                  <span className="text-xs text-muted">
                    {s.cycle} · from {formatDate(s.from)}
                    {s.paid ? "" : " · unpaid"}
                  </span>
                </td>
                <td className="px-3 py-2 text-right tabular-nums text-white">{formatRupee(s.spend)}</td>
                <ReachCells {...s} />
              </tr>
            ))}
          </ReportTable>
        )}
        <p className="text-xs text-muted">Counts are your whole store for the 30 days after each auction closed, so they include visits the slot didn’t bring.</p>
      </div>

      <div className="space-y-2">
        <p className="flex items-center gap-2 text-sm text-white">
          <Timer className="size-4 text-accent-bright" aria-hidden /> Offers
        </p>
        {r.offers.length === 0 ? (
          <p className="text-sm text-muted">No offers have started yet.</p>
        ) : (
          <ReportTable first="Offer" second="Code copies">
            {r.offers.map((o) => (
              <tr key={o.id}>
                <td className="px-3 py-2">
                  <span className="block text-white">{o.title}</span>
                  <span className={cn("text-xs", STATUS[o.status].cls)}>
                    {o.label} · {STATUS[o.status].label}
                  </span>
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{o.code ? formatCompactNumber(o.copies) : "—"}</td>
                <ReachCells {...o} />
              </tr>
            ))}
          </ReportTable>
        )}
        <p className="text-xs text-muted">While each offer ran, on the pieces it covers (or your whole store).</p>
      </div>
    </div>
  );
}
