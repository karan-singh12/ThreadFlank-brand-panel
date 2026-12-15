"use client";

import { useState } from "react";
import { Trophy } from "lucide-react";
import { ActionButton, Notice } from "@/components/ui/Controls";
import { useAuth } from "@/features/auth/AuthProvider";
import { formatRupee } from "@/lib/utils";
import { brandApi } from "../api";
import { useReadyPanel } from "../BrandPanelProvider";
import { buyPack } from "../billing/checkout";
import { errorMessage, useResource } from "../useResource";
import { cleanTitle, roundName } from "./parts";

/**
 * A slim banner for each slot this brand won and hasn't paid for yet; paying confirms the placement
 * (owner only). Paid wins drop off here; their invoices are in Billing.
 */
export function WinsSection() {
  const { token, user } = useAuth();
  const { brand } = useReadyPanel();
  const wins = useResource(brandApi.bidWins);
  const team = useResource(brandApi.team);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const unpaid = (wins.data ?? []).filter((w) => !w.paid);
  if (wins.status !== "ready" || (!unpaid.length && !notice)) return null;
  const isOwner = (team.data ?? []).some((m) => m.role === "OWNER" && m.email.toLowerCase() === (user?.email ?? "").toLowerCase());

  const pay = async (id: string, title: string) => {
    if (!token) return;
    setBusy(id);
    setNotice(null);
    try {
      const res = await buyPack(token, { id: `bid_${id}`, name: title }, undefined, { email: user?.email, name: brand.name });
      if (res.status === "paid") {
        setNotice({ tone: "success", text: `Paid. "${title}" is confirmed; the invoice is in Billing.` });
        wins.reload();
      }
    } catch (e) {
      setNotice({ tone: "error", text: errorMessage(e) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-2">
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
      {unpaid.map((w) => (
        <div
          key={w.id}
          className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-(--radius-panel) border border-gold/25 bg-[linear-gradient(90deg,rgba(246,196,83,0.14),rgba(246,196,83,0.02)_70%)] px-4 py-3.5 sm:px-5"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gold/15 ring-1 ring-gold/30">
            <Trophy className="size-[18px] text-gold" aria-hidden />
          </span>
          <div className="min-w-[180px] flex-1">
            <p className="text-sm font-medium text-white">
              You won #{w.rank} · {cleanTitle(w.title, w.rank)}
            </p>
            <p className="mt-0.5 text-xs text-muted">{isOwner || team.status !== "ready" ? `${roundName(w.period)} placement. Pay to lock it in.` : "Only the brand owner can pay for this slot."}</p>
          </div>
          <div className="ml-auto flex items-center gap-4">
            <span className="text-lg font-medium tabular-nums text-white">{formatRupee(w.amount ?? 0)}</span>
            <ActionButton loading={busy === w.id} disabled={!isOwner || (busy !== null && busy !== w.id)} onClick={() => void pay(w.id, `Runway slot #${w.rank}: ${w.title}`)} className="h-10">
              Pay now
            </ActionButton>
          </div>
        </div>
      ))}
    </div>
  );
}
