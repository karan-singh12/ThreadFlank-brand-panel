"use client";

import { useState } from "react";
import { Notice } from "@/components/ui/Controls";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthProvider";
import { cn } from "@/lib/utils";
import { brandApi } from "../api";
import type { NotifyKind } from "../types";
import { errorMessage, useResource } from "../useResource";

/** Which emails the owner and managers get. Each switch saves on its own. */
export function NotificationsPanel() {
  const { token } = useAuth();
  const settings = useResource(brandApi.notifySettings);
  const [busy, setBusy] = useState<NotifyKind | null>(null);
  const [error, setError] = useState("");

  const flip = async (kind: NotifyKind, on: boolean) => {
    if (!token) return;
    setBusy(kind);
    setError("");
    // Show the change at once; put it back if saving fails.
    settings.setData((prev) => (prev ? { ...prev, prefs: { ...prev.prefs, [kind]: on } } : prev));
    try {
      const saved = await brandApi.setNotifySettings(token, { [kind]: on });
      settings.setData(() => saved);
    } catch (e) {
      settings.setData((prev) => (prev ? { ...prev, prefs: { ...prev.prefs, [kind]: !on } } : prev));
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  if (settings.status === "loading") return <Skeleton className="h-56" />;
  if (settings.status === "error" || !settings.data) return <Notice tone="error">{settings.error || "Couldn’t load your notification settings."}</Notice>;

  const kinds = Object.entries(settings.data.kinds) as [NotifyKind, string][];
  return (
    <div className="space-y-4">
      <p className="text-sm text-subtle">Emails go to the owner and managers with a confirmed email address. Everything still shows in the panel when an email is off.</p>
      {error && <Notice tone="error">{error}</Notice>}
      <ul className="divide-y divide-white/8 rounded-2xl border border-white/10">
        {kinds.map(([kind, label]) => {
          const on = settings.data!.prefs[kind];
          const id = `notify-${kind}`;
          return (
            <li key={kind} className="flex items-center justify-between gap-4 px-4 py-3">
              <label htmlFor={id} className="text-sm text-white">
                {label}
              </label>
              <button
                id={id}
                type="button"
                role="switch"
                aria-checked={on}
                disabled={busy === kind}
                onClick={() => flip(kind, !on)}
                className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60", on ? "bg-accent" : "bg-white/15")}
              >
                <span className={cn("absolute top-0.5 size-5 rounded-full bg-white transition-[left]", on ? "left-[22px]" : "left-0.5")} />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
