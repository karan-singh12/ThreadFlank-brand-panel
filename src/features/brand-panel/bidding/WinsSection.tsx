"use client";

import { useState } from "react";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Card, SectionHeader } from "@/components/ui/Card";
import { ActionButton, Notice } from "@/components/ui/Controls";
import { useAuth } from "@/features/auth/AuthProvider";
import { formatRupee } from "@/lib/utils";
import { brandApi } from "../api";
import { useReadyPanel } from "../BrandPanelProvider";
import { buyPack } from "../billing/checkout";
import { errorMessage, useResource } from "../useResource";

const when = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** Slots this brand won, and paying for them through the same checkout as plans (owner only). Hidden until there's a win. */
export function WinsSection() {
  const { token, user } = useAuth();
  const { brand } = useReadyPanel();
  const wins = useResource(brandApi.bidWins);
  const team = useResource(brandApi.team);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  if (wins.status !== "ready" || !wins.data?.length) return null;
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
    <section className="space-y-3">
      <SectionHeader title="Your wins" hint="Slots you won when an auction closed. Pay for each one to confirm the placement." />
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
      {team.status === "ready" && !isOwner && wins.data.some((w) => !w.paid) && <Notice tone="info">Only the brand owner can pay for a slot.</Notice>}
      <Card className="divide-y divide-white/8 p-0 sm:p-0">
        {wins.data.map((w) => (
          <div key={w.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <Trophy className="size-4 shrink-0 text-[#f6c453]" aria-hidden />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">
                  #{w.rank} {w.title}
                </p>
                <p className="text-xs text-muted">
                  {w.category} · {w.period} · ended {when(w.endedAt)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm tabular-nums text-white">{formatRupee(w.amount ?? 0)}</span>
              {w.paid ? (
                <Badge>Paid</Badge>
              ) : (
                <ActionButton loading={busy === w.id} disabled={!isOwner || (busy !== null && busy !== w.id)} onClick={() => void pay(w.id, `Runway slot #${w.rank}: ${w.title}`)}>
                  Pay now
                </ActionButton>
              )}
            </div>
          </div>
        ))}
      </Card>
      <p className="text-xs text-muted">
        Receipts and GST invoices for paid slots are in <Link href="/billing" className="text-accent-bright hover:underline">Billing</Link>.
      </p>
    </section>
  );
}
