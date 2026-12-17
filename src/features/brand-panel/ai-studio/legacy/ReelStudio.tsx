"use client";

/* Legacy: AI Studio before the Dec 2026 redesign. No page uses this file; kept for reference only. */

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { Check, Clapperboard, ImagePlus, Play, SlidersHorizontal } from "lucide-react";
import { LogoMark } from "@/components/ui/LogoMark";
import { useAuth } from "@/features/auth/AuthProvider";
import { assetUrl } from "@/lib/api/config";
import { brandApi } from "../../api";
import { useReadyPanel } from "../../BrandPanelProvider";
import type { BrandReel, ReelShotInput, ReelStyle } from "../../types";
import { errorMessage, useResource } from "../../useResource";
import { InstagramMark } from "../channel-icons";
import { MAX_UPLOAD_MB, readAsDataUrl } from "../motion";
import { PhonePreview, type Cue, type Platform, type Segment } from "../PhonePreview";
import { ClipPane, EmptyPhone, MediaPane, RecentReels, ReelActions, ReelState, StylePane, Timeline, autoPresetId, moveOf, type Clip, type TimelineHandle } from "../reel-parts";
import { SHOW_SAMPLES, isSampleId, sampleReels, sampleShots } from "../samples";
import { ErrorBar, PaneTabs, StudioButton, Switcher, Workspace } from "../studio-ui";

const POLL_MS = 8000;
const LENGTH_FALLBACK = [15, 30, 45];
const loadStyles = brandApi.reelStyles;
const loadStatus = brandApi.reelStatus;
const loadReels = brandApi.reels;
const loadShots = brandApi.modelShots;
const loadPresets = brandApi.presets;

/** The three panes of the editor: one at a time on a phone, beside the preview on a tablet and up. */
type ReelPane = "media" | "style" | "clip";

const PLATFORMS: { id: Platform; label: string; icon: ReactNode }[] = [
  { id: "instagram", label: "Instagram", icon: <InstagramMark className="size-3.5" /> },
  { id: "threadflank", label: "ThreadFlank", icon: <LogoMark className="size-3.5" /> },
  { id: "shorts", label: "Shorts", icon: <Play className="size-3 fill-current text-[#ff4e45]" aria-hidden /> },
];

/** Same rule as the server: clips are trimmed (never stretched) so the reel lands on its length. */
function clipSeconds(target: number, style: Pick<ReelStyle, "introSec" | "outroSec"> | undefined, n: number, engineSec: number) {
  if (!target || !style || n < 1) return engineSec;
  const each = (target - style.introSec - style.outroSec) / n;
  return Math.max(2, Math.min(engineSec, Math.round(each * 10) / 10));
}

const siteOf = (url: string | undefined, fallback: string) => {
  if (!url) return fallback;
  try {
    return new URL(/^https?:/i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, "");
  } catch {
    return fallback;
  }
};

/** Reels for Instagram, Shorts and the ThreadFlank feed: three to five outfits, 15 to 45 seconds. */
export function ReelStudio() {
  const { token } = useAuth();
  const { brand, setCredits } = useReadyPanel();
  const styles = useResource(loadStyles);
  const status = useResource(loadStatus);
  const reels = useResource(loadReels);
  const shoots = useResource(loadShots);
  const presets = useResource(loadPresets);

  const [clips, setClips] = useState<Clip[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
  const [pane, setPane] = useState<ReelPane>("media");
  const [styleId, setStyleId] = useState<string | null>(null);
  const [lengthSec, setLengthSec] = useState(30);
  const [platform, setPlatform] = useState<Platform>("instagram");
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [cue, setCue] = useState<Cue | undefined>(undefined);
  const fileRef = useRef<HTMLInputElement>(null);
  const timelineRef = useRef<TimelineHandle>(null);
  const tick = useCallback((t: number) => timelineRef.current?.tick(t), []);

  const cfg = status.data;
  const cost = cfg?.cost ?? 60;
  const minShots = cfg?.minShots ?? 3;
  const maxShots = cfg?.maxShots ?? 5;
  const engineSec = cfg?.shotSeconds ?? 8;
  const lengths = cfg?.lengths?.length ? cfg.lengths : LENGTH_FALLBACK;
  const styleList = useMemo(() => styles.data ?? [], [styles.data]);
  const style = styleList.find((s) => s.id === styleId) ?? styleList[0];
  const moves = useMemo(() => presets.data ?? [], [presets.data]);

  // Samples stand in (development only) when the server has no reels or shoots to show.
  const realReels = useMemo(() => reels.data ?? [], [reels.data]);
  const useSampleReels = SHOW_SAMPLES && reels.status !== "loading" && realReels.length === 0;
  const all = useMemo(() => (useSampleReels ? sampleReels() : realReels), [useSampleReels, realReels]);
  const realShoots = useMemo(() => shoots.data ?? [], [shoots.data]);
  const shootList = useMemo(() => (SHOW_SAMPLES && shoots.status !== "loading" && realShoots.length === 0 ? sampleShots() : realShoots), [shoots.status, realShoots]);

  const busyReel = all.find((r) => r.status === "RENDERING" || r.status === "COMPOSING");
  const busyId = busyReel && !isSampleId(busyReel.id) ? busyReel.id : null;
  const open = all.find((r) => r.id === openId) ?? null;
  const clipIndex = clips.findIndex((c) => c.key === current);
  const clip = clipIndex >= 0 ? clips[clipIndex] : null;
  const added = useMemo(() => new Set(clips.map((c) => c.key)), [clips]);

  const each = clipSeconds(lengthSec, style, clips.length, engineSec);
  const runtime = style ? style.introSec + style.outroSec + clips.length * each : 0;
  const enough = clips.length >= minShots;
  const shortBy = enough && lengthSec - runtime > 1.5;
  const canAfford = brand.aiCredits >= cost;
  const canRun = Boolean(cfg?.available && enough && canAfford && style && !starting && !busyId);
  const site = siteOf(brand.websiteUrl, "threadflank.com");
  const outroLine = (style?.outroLine ?? "Try it on at {site}").replace("{brand}", brand.name).replace("{site}", site);

  // Reels finish in the background; listing them is what advances them server-side.
  const { setData: setReels } = reels;
  const poll = useCallback(() => {
    if (!token) return;
    brandApi
      .reels(token)
      .then((next) => setReels(() => next))
      .catch(() => undefined); // a missed check is retried on the next tick
  }, [token, setReels]);
  useEffect(() => {
    if (!busyId) return;
    const t = setInterval(poll, POLL_MS);
    return () => clearInterval(t);
  }, [busyId, poll]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2400);
    return () => clearTimeout(t);
  }, [toast]);

  /** The film the phone plays: the open reel, or the one being set up. Each outfit carries its camera move. */
  const segments = useMemo<Segment[]>(() => {
    if (!style) return [];
    const intro: Segment = { kind: "intro", sec: style.introSec };
    const outro: Segment = { kind: "outro", sec: style.outroSec, line: outroLine, site };
    const moveFor = (id: string | undefined) => moveOf(moves.find((m) => m.id === id));
    if (open) {
      const reelStyle = styleList.find((s) => s.id === open.styleId) ?? style;
      const n = open.shots.length || 1;
      const sec = open.durationSec ? Math.max(2, (open.durationSec - style.introSec - style.outroSec) / n) : engineSec;
      return [intro, ...open.shots.map((s, i) => ({ kind: "clip" as const, sec, image: s.sourceImageUrl, label: s.label, caption: s.caption, move: moveFor(autoPresetId(reelStyle, i, moves)) })), outro];
    }
    if (!clips.length) return [];
    return [intro, ...clips.map((c, i) => ({ kind: "clip" as const, sec: each, image: c.image, label: c.label, caption: c.caption, move: moveFor(c.presetId ?? autoPresetId(style, i, moves)) })), outro];
  }, [style, styleList, open, clips, each, engineSec, outroLine, site, moves]);

  const add = (c: Clip) => {
    setOpenId(null);
    setError("");
    setClips((list) => (list.length >= maxShots || list.some((x) => x.key === c.key) ? list : [...list, c]));
    setCurrent(c.key);
  };

  const addFiles = async (picked: File[]) => {
    let room = maxShots - clips.length;
    for (const file of picked) {
      if (room <= 0) break;
      if (!file.type.startsWith("image/")) {
        setError("Choose image files (JPG, PNG or WebP).");
        continue;
      }
      if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
        setError(`${file.name} is over ${MAX_UPLOAD_MB} MB.`);
        continue;
      }
      try {
        const dataUrl = await readAsDataUrl(file);
        add({ key: `u-${file.name}-${file.lastModified}`, image: dataUrl, label: "", caption: "", upload: { dataUrl, name: file.name } });
        room -= 1;
      } catch {
        setError(`We couldn't read ${file.name}.`);
      }
    }
  };

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    void addFiles(picked);
  };

  const patch = (changes: Partial<Clip>) => {
    if (!clip) return;
    setClips((list) => list.map((c) => (c.key === clip.key ? { ...c, ...changes } : c)));
  };
  const reorder = (from: number, to: number) => {
    if (from === to || to < 0 || to >= clips.length) return;
    setClips((list) => {
      const next = [...list];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };
  const drop = (key: string) => {
    setClips((list) => list.filter((c) => c.key !== key));
    setCurrent((c) => (c === key ? null : c));
  };

  /** Jumps the preview to `at` seconds. `n` changes each time, so the same spot can be asked for twice. */
  const seek = (at: number) => setCue((c) => ({ at, n: (c?.n ?? 0) + 1 }));
  const selectClip = (key: string) => {
    const i = clips.findIndex((c) => c.key === key);
    setCurrent(key);
    setPane("clip");
    if (i >= 0 && style) seek(style.introSec + i * each);
  };

  const start = async () => {
    if (!token || !style || !canRun) return;
    if (clips.some((c) => c.key.startsWith("s-sample"))) {
      setError("Sample shoots are for the preview only. Use your own photos or catalog pieces.");
      return;
    }
    setStarting(true);
    setError("");
    try {
      // Uploads are stored first, so the request carries links rather than megabytes of image data.
      const payload: ReelShotInput[] = [];
      for (const c of clips) {
        const text = { label: c.label.trim() || undefined, caption: c.caption.trim() || undefined, presetId: c.presetId };
        if (c.garmentId) payload.push({ garmentId: c.garmentId, ...text });
        else if (c.upload) payload.push({ customImageUrl: (await brandApi.uploadBase64(token, c.upload.dataUrl, c.upload.name)).url, ...text });
        else payload.push({ customImageUrl: c.image, ...text });
      }
      const { reel, remainingCredits } = await brandApi.createReel(token, { title: title.trim() || undefined, styleId: style.id, shots: payload, prompt: prompt.trim() || undefined, lengthSec });
      setCredits(remainingCredits);
      setReels((prev) => [reel, ...(prev ?? [])]);
      setOpenId(reel.id);
      setClips([]);
      setCurrent(null);
      setTitle("");
      setPrompt("");
      setPane("media");
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setStarting(false);
    }
  };

  const share = async (reel: BrandReel) => {
    if (!token || isSampleId(reel.id)) return;
    try {
      const res = await brandApi.shareReelToStory(token, reel.id);
      setToast(res.alreadyLive ? "Already on your story" : "Posted to your ThreadFlank story");
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(assetUrl(url));
      setToast("Link copied");
    } catch {
      /* clipboard blocked: the download button still works */
    }
  };

  const brandMark = { name: brand.name, logo: brand.logo, handle: brand.slug, verified: brand.verified };
  const titlePlaceholder = style ? `${brand.name} — ${style.name}` : "Reel title";
  const statusLine = busyId
    ? "A reel is being made. Start the next one when it's done."
    : cfg && status.status === "ready" && !cfg.available
      ? "Rendering is offline on this server. Nothing is charged."
      : !canAfford
        ? `You have ${brand.aiCredits} credits.`
        : shortBy
          ? `Add ${Math.max(1, Math.min(maxShots, Math.ceil((lengthSec - (style?.introSec ?? 2) - (style?.outroSec ?? 3)) / engineSec)) - clips.length)} more outfits to fill ${lengthSec}s.`
          : enough
            ? `9:16 MP4 for Instagram, Shorts and ThreadFlank · ${brand.aiCredits} credits left`
            : `${minShots - clips.length} more ${minShots - clips.length === 1 ? "outfit" : "outfits"} to make a reel.`;

  return (
    <Workspace className="reel-editor relative min-h-0 flex-1 overflow-hidden">
      {error && <ErrorBar message={error} onClose={() => setError("")} />}
      {toast && (
        <p role="status" className="absolute left-1/2 top-3 z-40 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-edge bg-panel px-3.5 py-1.5 text-xs font-medium text-fg shadow-(--shadow-pop)">
          <Check className="size-3.5 text-green" aria-hidden /> {toast}
        </p>
      )}

      {/* ── The phone ── */}
      <div data-area="player" className="flex min-h-0 min-w-0 flex-col gap-2.5 p-3 md:p-4">
        <div className="flex shrink-0 items-center gap-2">
          <Switcher
            label="Preview on"
            value={platform}
            onChange={setPlatform}
            className="min-w-0"
            options={PLATFORMS.map((p) => ({
              id: p.id,
              label: (
                <>
                  {p.icon}
                  <span className="sr-only sm:not-sr-only">{p.label}</span>
                </>
              ),
            }))}
          />
          <div className="ml-auto shrink-0">
            <RecentReels reels={all} openId={openId} onOpen={setOpenId} />
          </div>
        </div>
        <PhonePreview
          className="min-h-0 flex-1"
          segments={segments}
          platform={platform}
          brand={brandMark}
          caption={open?.title ?? (title.trim() || `${brand.name} — ${style?.name ?? "new reel"}`)}
          videoUrl={open?.status === "READY" && open.videoUrl ? assetUrl(open.videoUrl) : null}
          overlay={open && open.status !== "READY" ? <ReelState reel={open} /> : undefined}
          empty={<EmptyPhone onAdd={() => setPane("media")} brandName={brand.name} />}
          cue={cue}
          onTick={tick}
        />
      </div>

      {/* ── Panes: one visible at a time ── */}
      <PaneTabs
        area="tabs"
        label="Edit the reel"
        value={pane}
        onChange={setPane}
        className="mx-3 mt-3 md:mx-4 md:mt-4"
        options={[
          {
            id: "media",
            label: (
              <>
                <ImagePlus className="size-3.5" aria-hidden /> Outfits <span className="tabular-nums text-fg-3">{clips.length}/{maxShots}</span>
              </>
            ),
          },
          { id: "style", label: <><Clapperboard className="size-3.5" aria-hidden /> Style</> },
          { id: "clip", label: <><SlidersHorizontal className="size-3.5" aria-hidden /> Outfit</>, disabled: clips.length === 0 },
        ]}
      />

      {pane === "media" && (
        <MediaPane
          area="pane"
          shoots={shootList}
          shootsLoading={shoots.status === "loading"}
          added={added}
          count={clips.length}
          max={maxShots}
          onAdd={add}
          onUpload={() => fileRef.current?.click()}
          onFiles={(files) => void addFiles(files)}
          onError={setError}
        />
      )}
      {pane === "style" && (
        <StylePane
          area="pane"
          styles={styleList}
          stylesStatus={styles.status}
          stylesError={styles.error}
          onRetry={styles.reload}
          style={style}
          onStyle={setStyleId}
          lengths={lengths}
          lengthSec={lengthSec}
          onLength={setLengthSec}
          runtime={runtime}
          count={clips.length}
          title={title}
          onTitle={setTitle}
          titlePlaceholder={titlePlaceholder}
          prompt={prompt}
          onPrompt={setPrompt}
        />
      )}
      {pane === "clip" && (
        <ClipPane
          area="pane"
          clip={clip}
          index={clipIndex}
          count={clips.length}
          each={each}
          moves={moves}
          autoId={clip ? autoPresetId(style, clipIndex, moves) : undefined}
          onPatch={patch}
          onShift={(by) => reorder(clipIndex, clipIndex + by)}
          onRemove={() => clip && drop(clip.key)}
          onAdd={() => setPane("media")}
        />
      )}

      {/* ── Timeline and the make / share bar ── */}
      <div data-area="foot" className="shrink-0 space-y-3 border-t border-edge bg-panel px-3 py-3 sm:px-4">
        {open ? (
          <>
            <p className="truncate text-center text-xs text-fg-3">
              {open.title} · {open.styleName}
              {open.durationSec ? ` · ${open.durationSec}s` : ""}
            </p>
            <ReelActions reel={open} onCopy={copyLink} onShare={share} onNew={() => setOpenId(null)} />
          </>
        ) : (
          <>
            <Timeline
              ref={timelineRef}
              clips={clips}
              each={each}
              intro={style?.introSec ?? 2}
              outro={style?.outroSec ?? 3}
              target={lengthSec}
              selected={current}
              live
              canAdd={clips.length < maxShots}
              onSelect={selectClip}
              onSeek={seek}
              onReorder={reorder}
              onAdd={() => setPane("media")}
            />
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 text-sm">
                <p className="truncate font-semibold tabular-nums text-fg">{clips.length ? `${Math.round(runtime)}s reel · ${clips.length} ${clips.length === 1 ? "outfit" : "outfits"}` : "Add outfits to start"}</p>
                <p className="truncate text-xs text-fg-3">{statusLine}</p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                {cfg?.available && !canAfford && (
                  <Link href="/billing" className="text-xs font-medium text-fg hover:underline">
                    Buy credits
                  </Link>
                )}
                <StudioButton onClick={start} loading={starting} disabled={!canRun} className="h-10 px-4 sm:px-5">
                  {starting ? "Starting…" : `Create reel · ${cost}`}
                </StudioButton>
              </div>
            </div>
          </>
        )}
      </div>

      <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={onPick} />
    </Workspace>
  );
}
