"use client";

import { useCallback } from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/EmptyState";
import { formatCompactNumber, formatDate } from "@/lib/utils";
import { brandApi } from "../api";
import { useResource } from "../useResource";
import type { LaunchWindow } from "../types";

const ROWS: [keyof LaunchWindow, string][] = [
  ["views", "Piece views"],
  ["drapes", "Try-ons"],
  ["saves", "Saves"],
  ["shares", "Shares"],
  ["clicks", "Buy clicks"],
];

/** How a launch went: its first day and week, and how much of the waitlist came back. */
export function LaunchReportView({ dropId }: { dropId: string }) {
  const load = useCallback((token: string, signal: AbortSignal) => brandApi.dropReport(token, dropId, signal), [dropId]);
  const r = useResource(load);
  if (r.status === "loading") return <Skeleton className="h-56" />;
  if (r.status === "error" || !r.data) return <ErrorState message={r.error} onRetry={r.reload} />;
  const d = r.data;

  if (!d.launched) {
    return (
      <div className="space-y-2 text-sm text-subtle">
        <p>
          “{d.title}” launches on {formatDate(d.launchDate, true)}. The report fills in from then.
        </p>
        <p>
          <span className="text-white">{d.waitlist.toLocaleString("en-IN")}</span> waiting so far · <span className="text-white">{d.livePieces}</span> live pieces in “{d.collectionName}”.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <p className="text-xs text-muted">
        Launched {formatDate(d.launchDate, true)}
        {d.stillCounting ? " · the 7-day numbers are still coming in" : ""}
      </p>
      <table className="w-full text-sm">
        <thead className="text-[11px] uppercase tracking-[0.08em] text-muted">
          <tr>
            <th className="py-1.5 text-left font-medium">On “{d.collectionName}” pieces</th>
            <th className="py-1.5 text-right font-medium">First 24 hours</th>
            <th className="py-1.5 text-right font-medium">First 7 days</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map(([k, label]) => (
            <tr key={k} className="border-t border-white/5">
              <td className="py-2 text-subtle">{label}</td>
              <td className="py-2 text-right tabular-nums text-white">{formatCompactNumber(d.first24h[k])}</td>
              <td className="py-2 text-right tabular-nums text-white">{formatCompactNumber(d.first7d[k])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-white/[0.04] p-3">
          <p className="text-[11px] uppercase tracking-[0.08em] text-muted">Waitlist that tried it on</p>
          <p className="mt-1 text-xl font-medium tabular-nums text-white">{d.waitlistConversion == null ? "—" : `${d.waitlistConversion}%`}</p>
          <p className="text-xs text-muted">
            {d.waitlistTriedOn} of {d.waitlist}
          </p>
        </div>
        <div className="rounded-xl bg-white/[0.04] p-3">
          <p className="text-[11px] uppercase tracking-[0.08em] text-muted">Try-on to buy click</p>
          <p className="mt-1 text-xl font-medium tabular-nums text-white">{d.clickRate == null ? "—" : `${d.clickRate}%`}</p>
          <p className="text-xs text-muted">First 7 days</p>
        </div>
      </div>
      <p className="text-[11px] text-muted">Buy clicks are counted without knowing who clicked, so waitlist conversion is measured to try-on.</p>
    </div>
  );
}
