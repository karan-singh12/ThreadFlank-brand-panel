"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Clapperboard, Plus, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Photo } from "@/components/ui/Photo";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthProvider";
import { assetUrl } from "@/lib/api/config";
import { brandApi } from "../api";
import { BrandPage } from "../BrandPage";
import type { BrandReel } from "../types";
import { errorMessage, useResource } from "../useResource";
import { ReelActions, ReelState } from "./reel-parts";
import { SHOW_SAMPLES, isSampleId, sampleReels } from "./samples";
import { Hint, MediaBadge, Switcher } from "./studio-ui";

const POLL_MS = 8000;
type Filter = "all" | "ready" | "busy" | "failed";

const isBusy = (r: BrandReel) => r.status === "RENDERING" || r.status === "COMPOSING";
const bucket = (r: BrandReel): Exclude<Filter, "all"> => (r.status === "READY" ? "ready" : r.status === "FAILED" ? "failed" : "busy");
const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/** Every reel the brand has made, newest first. Open one to watch it, post it to the story, or delete it. */
export function ReelsView() {
  const { token } = useAuth();
  const router = useRouter();
  const reels = useResource(brandApi.reels);
  const { setData } = reels;

  const [filter, setFilter] = useState<Filter>("all");
  const [openId, setOpenId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  // Samples stand in (development only) when the brand has no reels yet.
  const realReels = useMemo(() => reels.data ?? [], [reels.data]);
  const all = useMemo(() => (SHOW_SAMPLES && reels.status === "ready" && realReels.length === 0 ? sampleReels() : realReels), [reels.status, realReels]);
  const anyBusy = realReels.some(isBusy);

  // Reels finish in the background; listing them is what advances them server-side.
  useEffect(() => {
    if (!token || !anyBusy) return;
    const t = setInterval(() => {
      brandApi
        .reels(token)
        .then((next) => setData(() => next))
        .catch(() => undefined); // a missed check is retried on the next tick
    }, POLL_MS);
    return () => clearInterval(t);
  }, [token, anyBusy, setData]);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(""), 2400);
    return () => clearTimeout(t);
  }, [note]);

  const counts = useMemo(() => {
    const c = { all: all.length, ready: 0, busy: 0, failed: 0 };
    for (const r of all) c[bucket(r)] += 1;
    return c;
  }, [all]);
  const shown = useMemo(() => (filter === "all" ? all : all.filter((r) => bucket(r) === filter)), [all, filter]);
  const open = all.find((r) => r.id === openId) ?? null;

  const close = () => {
    setOpenId(null);
    setNote("");
  };

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(assetUrl(url));
      setNote("Link copied");
    } catch {
      setNote("Couldn't copy. Use Download instead.");
    }
  };

  const share = async (reel: BrandReel) => {
    if (!token || isSampleId(reel.id)) return;
    setError("");
    try {
      const res = await brandApi.shareReelToStory(token, reel.id);
      setNote(res.alreadyLive ? "Already on your story" : "Posted to your ThreadFlank story");
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const remove = async (reel: BrandReel) => {
    if (!token || isSampleId(reel.id) || !confirm(`Delete "${reel.title}"? This can't be undone.`)) return;
    setError("");
    try {
      await brandApi.deleteReel(token, reel.id);
      setData((prev) => (prev ?? []).filter((r) => r.id !== reel.id));
      close();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: `All ${counts.all}` },
    { id: "ready", label: `Ready ${counts.ready}` },
    { id: "busy", label: `In progress ${counts.busy}` },
    { id: "failed", label: `Failed ${counts.failed}` },
  ];

  return (
    <BrandPage
      head={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-lg font-semibold text-fg">My reels</h1>
            <p className="text-xs tabular-nums text-fg-3">
              {counts.all} {counts.all === 1 ? "reel" : "reels"} · {counts.ready} ready
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Switcher label="Show" value={filter} onChange={setFilter} options={filters.map((f) => ({ id: f.id, label: f.label }))} />
            <Link href="/ai-studio" className="studio-primary inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-medium">
              <Plus className="size-4" aria-hidden /> New reel
            </Link>
          </div>
          {error && (
            <div className="w-full">
              <Hint tone="error">{error}</Hint>
            </div>
          )}
        </div>
      }
    >
      {reels.status === "loading" && !reels.data ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="aspect-9/16" />
          ))}
        </div>
      ) : reels.status === "error" && !reels.data ? (
        <div className="space-y-3 rounded-xl border border-dashed border-edge px-4 py-10 text-center">
          <p className="text-sm text-fg-2">{reels.error}</p>
          <button type="button" onClick={reels.reload} className="text-sm font-medium text-fg hover:underline">
            Try again
          </button>
        </div>
      ) : all.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-edge px-6 py-14 text-center">
          <span className="flex size-11 items-center justify-center rounded-xl bg-field-hi">
            <Clapperboard className="size-5 text-fg-2" aria-hidden />
          </span>
          <p className="text-sm font-semibold text-fg">No reels yet</p>
          <p className="max-w-85 text-xs text-fg-3">Make a reel in AI Studio and it lands here, ready to post.</p>
          <Link href="/ai-studio" className="studio-primary mt-1 inline-flex h-9 items-center rounded-full px-4 text-xs font-medium">
            Make a reel
          </Link>
        </div>
      ) : shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-edge px-4 py-10 text-center text-sm text-fg-3">No reels in this view.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {shown.map((r) => {
            const cover = r.shots[0]?.sourceImageUrl;
            return (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => {
                    setNote("");
                    setOpenId(r.id);
                  }}
                  className="group relative block aspect-9/16 w-full overflow-hidden rounded-xl border border-edge bg-field text-left transition-colors hover:border-fg-3"
                >
                  {r.status === "READY" && r.videoUrl ? (
                    <video src={assetUrl(r.videoUrl)} muted playsInline preload="metadata" className="absolute inset-0 size-full object-cover" />
                  ) : cover ? (
                    <Photo src={cover} alt="" className="object-top" />
                  ) : null}
                  {r.status !== "READY" && (
                    <span className="absolute inset-0">
                      <ReelState reel={r} />
                    </span>
                  )}
                  <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 via-black/40 to-transparent px-3 pb-2.5 pt-10">
                    <span className="block truncate text-xs font-semibold text-white">{r.title}</span>
                    <span className="block truncate text-[10px] text-white/70 tabular-nums">
                      {r.styleName}
                      {r.durationSec ? ` · ${r.durationSec}s` : ""} · {shortDate(r.createdAt)}
                    </span>
                  </span>
                  {isSampleId(r.id) && <MediaBadge className="absolute left-2 top-2">Sample</MediaBadge>}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Modal open={Boolean(open)} onClose={close} title={open?.title ?? "Reel"}>
        {open && (
          <div className="space-y-4">
            <div className="relative mx-auto aspect-9/16 max-h-[56dvh] overflow-hidden rounded-xl border border-edge bg-black">
              {open.status === "READY" && open.videoUrl ? (
                <video src={assetUrl(open.videoUrl)} controls playsInline className="size-full object-contain" />
              ) : open.status === "READY" ? (
                <Photo src={open.shots[0]?.sourceImageUrl ?? ""} alt="" className="object-top" />
              ) : (
                <ReelState reel={open} />
              )}
            </div>
            <p className="text-center text-xs tabular-nums text-fg-3">
              {open.styleName}
              {open.durationSec ? ` · ${open.durationSec}s` : ""} · {open.shotsTotal} {open.shotsTotal === 1 ? "outfit" : "outfits"} · {shortDate(open.createdAt)}
            </p>
            {open.status !== "FAILED" && <ReelActions reel={open} onCopy={copyLink} onShare={share} onNew={() => router.push("/ai-studio")} />}
            <div className="flex min-h-5 items-center justify-between gap-3">
              <p role="status" className="text-xs text-green">
                {note}
              </p>
              {!isSampleId(open.id) && (
                <button type="button" onClick={() => remove(open)} className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs text-fg-3 transition-colors hover:text-red-300">
                  <Trash2 className="size-3.5" aria-hidden /> Delete reel
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </BrandPage>
  );
}
