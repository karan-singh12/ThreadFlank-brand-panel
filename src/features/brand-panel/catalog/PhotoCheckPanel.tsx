"use client";

import { useState } from "react";
import { Camera, CheckCircle2, CircleAlert } from "lucide-react";
import { ActionButton, Notice } from "@/components/ui/Controls";
import { useAuth } from "@/features/auth/AuthProvider";
import { cn, formatRelative } from "@/lib/utils";
import { brandApi } from "../api";
import { errorMessage } from "../useResource";
import type { PhotoCheck } from "../types";

const LABEL: Record<PhotoCheck["status"], string> = {
  missing: "No photo yet",
  unchecked: "Not checked yet",
  good: "Ready for try-on",
  needs_work: "Photo needs work",
};

/**
 * What the try-on photo check found for a saved piece, with a way to run it again. It's advice:
 * shoppers can still try the piece on, but a clean front photo gives a far better try-on.
 */
export function PhotoCheckPanel({ productId, initial, photoChanged }: { productId?: string; initial?: PhotoCheck; photoChanged: boolean }) {
  const { token } = useAuth();
  const [check, setCheck] = useState<PhotoCheck | undefined>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  if (!productId) {
    return <p className="text-xs text-muted">After you save, we check the main photo for try-on: a front view of the whole piece on a plain background works best.</p>;
  }
  if (photoChanged) {
    return <p className="text-xs text-muted">The main photo changed. It will be checked for try-on when you save.</p>;
  }

  const run = async () => {
    if (!token) return;
    setBusy(true);
    setError("");
    setNote("");
    try {
      const r = await brandApi.checkPhoto(token, productId);
      setCheck({ status: r.status, score: r.score, issues: r.issues, checkedAt: r.checkedAt ?? undefined });
      if (!r.checked) setNote("The full check couldn't run right now, so this is the last result we have. Try again in a while.");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const status = check?.status ?? "unchecked";
  const good = status === "good";
  return (
    <div className={cn("rounded-2xl border p-4", good ? "border-green/25 bg-green/[0.05]" : status === "needs_work" ? "border-[#f6c453]/25 bg-[#f6c453]/[0.05]" : "border-white/10 bg-white/[0.02]")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-medium text-white">
            {good ? <CheckCircle2 className="size-4 text-green" aria-hidden /> : status === "needs_work" ? <CircleAlert className="size-4 text-[#f6c453]" aria-hidden /> : <Camera className="size-4 text-muted" aria-hidden />}
            {LABEL[status]}
            {check?.checkedAt && (status === "good" || status === "needs_work") && <span className="text-xs font-normal tabular-nums text-muted">{check.score}/100</span>}
          </p>
          {check?.checkedAt && <p className="mt-0.5 text-[11px] text-muted">Checked {formatRelative(check.checkedAt)}</p>}
        </div>
        {status !== "missing" && (
          <ActionButton variant="ghost" loading={busy} onClick={() => void run()}>
            {check?.checkedAt ? "Check again" : "Check photo"}
          </ActionButton>
        )}
      </div>
      {check && check.issues.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {check.issues.map((i) => (
            <li key={i} className="flex gap-2 text-xs text-subtle">
              <span aria-hidden className="mt-1.5 size-1 shrink-0 rounded-full bg-current" />
              {i}
            </li>
          ))}
        </ul>
      )}
      {note && <p className="mt-2 text-[11px] text-muted">{note}</p>}
      {error && (
        <div className="mt-3">
          <Notice tone="error">{error}</Notice>
        </div>
      )}
    </div>
  );
}
