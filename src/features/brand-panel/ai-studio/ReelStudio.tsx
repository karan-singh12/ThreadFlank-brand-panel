"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronRight, Eye, Play, X } from "lucide-react";
import { Photo } from "@/components/ui/Photo";
import { LogoMark } from "@/components/ui/LogoMark";
import { useAuth } from "@/features/auth/AuthProvider";
import { assetUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";
import { brandApi } from "../api";
import { useReadyPanel } from "../BrandPanelProvider";
import type { BrandReel, ReelShotInput, ReelStyle } from "../types";
import { errorMessage, useResource } from "../useResource";
import { InstagramMark } from "./channel-icons";
import { MAX_UPLOAD_MB, readAsDataUrl } from "./motion";
import { PhonePreview, type Cue, type Platform, type Segment } from "./PhonePreview";
import { EmptyPhone, MediaPane, RecentReels, ReelActions, ReelState, Timeline, autoPresetId, moveOf, type Clip, type TimelineHandle } from "./reel-parts";
import { BriefForm, buildReelBrief } from "./ReelBrief";
import { SHOW_SAMPLES, isSampleId, sampleReels, sampleShots } from "./samples";
import { ErrorBar, StudioButton, Workspace } from "./studio-ui";

const POLL_MS = 8000;
const LENGTH_FALLBACK = [15, 30, 45];
const loadStyles = brandApi.reelStyles;
const loadStatus = brandApi.reelStatus;
const loadReels = brandApi.reels;
const loadShots = brandApi.modelShots;
const loadPresets = brandApi.presets;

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
export function ReelStudio({ hidden }: { hidden?: boolean }) {
  const { token } = useAuth();
  const { brand, setCredits } = useReadyPanel();
  const styles = useResource(loadStyles);
  const status = useResource(loadStatus);
  const reels = useResource(loadReels);
  const shoots = useResource(loadShots);
  const presets = useResource(loadPresets);

  const [clips, setClips] = useState<Clip[]>([]);
  const [current, setCurrent] = useState<string | null>(null);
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
  /** Two steps: pick the outfits, then fill the brief the reel is generated from. */
  const [step, setStep] = useState<"pick" | "brief">("pick");
  const fileRef = useRef<HTMLInputElement>(null);
  const timelineRef = useRef<TimelineHandle>(null);
  const tick = useCallback((t: number) => timelineRef.current?.tick(t), []);
  const topRef = useRef<HTMLDivElement>(null);
  const toTop = () => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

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

  const patch = (key: string, changes: Partial<Clip>) => setClips((list) => list.map((c) => (c.key === key ? { ...c, ...changes } : c)));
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
    setCurrent((c) => (c === key ? null : key));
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
      setStep("pick");
      setTitle("");
      setPrompt("");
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

  const onBrief = step === "brief" && clips.length > 0;
  const toPick = () => {
    setStep("pick");
    toTop();
  };
  const brief = style
    ? buildReelBrief({ brand: { name: brand.name, handle: brand.slug, site, logo: brand.logo }, style, lengthSec, platform, title, prompt, clips, each, moves, autoId: (i) => autoPresetId(style, i, moves), outroLine })
    : null;

  const brandMark = { name: brand.name, logo: brand.logo, handle: brand.slug, verified: brand.verified };
  const titlePlaceholder = style ? `${brand.name} — ${style.name}` : "Reel title";
  const statusLine = busyId
    ? "A reel is being made. Start the next one when it's done."
    : cfg && status.status === "ready" && !cfg.available
      ? ""
      : !canAfford
        ? `You have ${brand.aiCredits} credits.`
        : shortBy
          ? `Add ${Math.max(1, Math.min(maxShots, Math.ceil((lengthSec - (style?.introSec ?? 2) - (style?.outroSec ?? 3)) / engineSec)) - clips.length)} more outfits to fill ${lengthSec}s.`
          : enough
            ? `${brand.aiCredits} credits left`
            :`${minShots - clips.length} more ${minShots - clips.length === 1 ? "outfit" : "outfits"} to make a reel.`;

  return (
    // Phones: the page scrolls as a whole (no inner scroller to trap touch), steps first, the phone
    // after them. Tablets and up: one screen, the phone on the left, the steps scrolling beside it.
    <div className={cn("flex flex-col gap-4 md:min-h-0 md:flex-1 md:flex-row md:gap-5 md:pb-4", hidden && "hidden")}>
      {/* ── Left: the phone, as tall as the page ── */}
      <div id="reel-preview" className="studio-phone-col relative order-last flex h-[min(70dvh,560px)] shrink-0 scroll-mt-[calc(var(--app-header)+1rem)] flex-col items-center gap-3 md:order-none md:h-auto">
        {/* A soft light behind the phone, so it stands on a stage rather than in an empty column */}
        <div aria-hidden className="dark-only pointer-events-none absolute inset-x-[-20%] top-[12%] bottom-[18%] rounded-full bg-[radial-gradient(closest-side,rgba(124,92,255,0.16),rgba(31,143,255,0.06)_60%,transparent)] blur-2xl" />
        <PhonePreview
          className="min-h-0 w-full flex-1"
          segments={segments}
          platform={platform}
          brand={brandMark}
          caption={open?.title ?? (title.trim() || `${brand.name} — ${style?.name ?? "new reel"}`)}
          videoUrl={open?.status === "READY" && open.videoUrl ? assetUrl(open.videoUrl) : null}
          overlay={open && open.status !== "READY" ? <ReelState reel={open} /> : undefined}
          empty={<EmptyPhone onAdd={toPick} brandName={brand.name} />}
          cue={cue}
          onTick={tick}
          paused={hidden}
          cardColor={style?.cardColor}
          controls={
            // Which app the phone mimics: icons only, so it shares the row with play / pause.
            <div role="radiogroup" aria-label="Preview on" className="seg-track flex gap-0.5 rounded-full border border-edge bg-field p-0.5">
              {PLATFORMS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={platform === p.id}
                  aria-label={p.label}
                  title={p.label}
                  onClick={() => setPlatform(p.id)}
                  className={cn("flex size-8 items-center justify-center rounded-full transition-colors", platform === p.id ? "bg-white/90" : "hover:bg-white/8")}
                >
                  {p.icon}
                </button>
              ))}
            </div>
          }
        />
      </div>

      {/* ── Right: step 1 picks the outfits, step 2 is the brief the reel is generated from ── */}
      <Workspace bare className="relative flex flex-col md:min-h-0 md:min-w-0 md:flex-1 md:overflow-hidden">
        {/* Phones only: the preview sits below the steps, so say it's there. */}
        <a href="#reel-preview" className="mb-3 flex h-10 items-center justify-center gap-2 rounded-full border border-edge bg-field text-sm font-medium text-fg md:hidden">
          <Eye className="size-4" aria-hidden />
          Preview on phone
        </a>
        {error && <ErrorBar message={error} onClose={() => setError("")} />}
        {toast && (
          <p role="status" className="absolute left-1/2 top-3 z-40 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-edge bg-panel px-3.5 py-1.5 text-xs font-medium text-fg shadow-(--shadow-pop)">
            <Check className="size-3.5 text-green" aria-hidden /> {toast}
          </p>
        )}

        <header className="flex shrink-0 items-center gap-2 border-b border-edge px-4 py-3">
          <ol aria-label="Steps" className="flex min-w-0 items-center gap-1.5 text-sm">
            {[
              { id: "pick" as const, n: 1, label: "Outfits", meta: `${clips.length}/${maxShots}`, ok: true },
              { id: "brief" as const, n: 2, label: "Brief", meta: "", ok: clips.length > 0 },
            ].map((s, i) => {
              const on = (onBrief ? "brief" : "pick") === s.id;
              return (
                <li key={s.id} className="flex items-center gap-1.5">
                  {i > 0 && <ChevronRight className="size-4 text-fg-3" aria-hidden />}
                  <button
                    type="button"
                    disabled={!s.ok}
                    onClick={() => setStep(s.id)}
                    aria-current={on ? "step" : undefined}
                    className={cn("flex h-8 items-center gap-2 rounded-full px-2.5 font-medium transition-colors disabled:opacity-40", on ? "text-fg" : "text-fg-3 hover:text-fg")}
                  >
                    <span className={cn("flex size-5 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums", on ? "bg-pick text-ink-strong" : "border border-edge")}>{s.n}</span>
                    {s.label}
                    {s.meta && <span className="text-xs font-normal text-fg-3 tabular-nums">{s.meta}</span>}
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="ml-auto">
            <RecentReels reels={all} openId={openId} onOpen={setOpenId} />
          </div>
        </header>

        <div className="scroll-area md:min-h-0 md:flex-1 md:overflow-y-auto">
          <div ref={topRef} />
          <div className={cn(onBrief && "hidden")}>
            <MediaPane
              area="media"
              shoots={shootList}
              shootsLoading={shoots.status === "loading"}
              added={added}
              count={clips.length}
              max={maxShots}
              onAdd={add}
              onUpload={() => fileRef.current?.click()}
              onFiles={(files) => void addFiles(files)}
              onError={setError}
              uploads={clips.filter((c) => c.upload)}
            />
          </div>
          {onBrief && (
            <BriefForm
              clips={clips}
              each={each}
              moves={moves}
              autoId={(i) => autoPresetId(style, i, moves)}
              onPatch={patch}
              onShift={(i, by) => reorder(i, i + by)}
              onRemove={drop}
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
              title={title}
              onTitle={setTitle}
              titlePlaceholder={titlePlaceholder}
              prompt={prompt}
              onPrompt={setPrompt}
              brief={brief}
            />
          )}
        </div>

        {/* ── The bar: picked outfits and Next, the timeline and Create, or a finished reel's actions ── */}
        {(open || clips.length > 0) && (
          <div className="sticky bottom-[var(--app-tabbar)] z-20 shrink-0 space-y-3 border-t border-edge bg-canvas px-3 py-3 sm:px-4 md:bottom-0 md:bg-transparent md:pr-6">
            {open ? (
              <div className="flex flex-wrap items-center gap-3">
                <span className="relative aspect-9/16 w-9 shrink-0 overflow-hidden rounded-md bg-field-hi ring-1 ring-edge">
                  {open.shots[0] && <Photo src={open.shots[0].sourceImageUrl} alt="" className="object-top" />}
                </span>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-semibold text-fg">{open.title}</p>
                  <p className={cn("truncate text-xs", open.status === "FAILED" ? "text-gold" : "text-fg-3")}>
                    {open.status === "READY"
                      ? `Ready · ${open.styleName}${open.durationSec ? ` · ${open.durationSec}s` : ""}`
                      : open.status === "FAILED"
                        ? "Didn't render"
                        : "Rendering. It keeps going if you leave; download when it's ready."}
                  </p>
                </div>
                <ReelActions reel={open} onCopy={copyLink} onShare={share} onNew={() => setOpenId(null)} />
              </div>
            ) : !onBrief ? (
              <div className="flex items-center gap-3">
                <ul className="flex min-w-0 items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {clips.map((c, i) => (
                    <li key={c.key} className="shrink-0">
                      <button type="button" onClick={() => drop(c.key)} title="Remove" aria-label={`Remove outfit ${i + 1}`} className="group relative block aspect-3/4 w-9 overflow-hidden rounded-md bg-field-hi ring-1 ring-edge">
                        <Photo src={c.image} alt="" className="object-top" />
                        <span className="absolute inset-0 hidden items-center justify-center bg-black/60 text-snow group-hover:flex">
                          <X className="size-3.5" aria-hidden />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                <p className="min-w-0 flex-1 truncate text-xs text-fg-3">{enough ? `${clips.length} outfits picked` : `${minShots - clips.length} more ${minShots - clips.length === 1 ? "outfit" : "outfits"} to make a reel`}</p>
                <StudioButton onClick={() => setStep("brief")} className="h-10 shrink-0 px-4 sm:px-5">
                  Next: brief <ArrowRight className="size-4" aria-hidden />
                </StudioButton>
              </div>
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
                  onAdd={toPick}
                />
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 text-sm">
                    <p className="truncate font-semibold tabular-nums text-fg">{`${Math.round(runtime)}s reel · ${clips.length} ${clips.length === 1 ? "outfit" : "outfits"}`}</p>
                    {statusLine && <p className="truncate text-xs text-fg-3">{statusLine}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                    {cfg?.available && !canAfford && (
                      <Link href="/billing" className="text-xs font-medium text-fg hover:underline">
                        Buy credits
                      </Link>
                    )}
                    <StudioButton variant="secondary" onClick={toPick} className="h-10 px-4">
                      <ArrowLeft className="size-4" aria-hidden /> Outfits
                    </StudioButton>
                    <StudioButton onClick={start} loading={starting} disabled={!canRun} title={cfg && !cfg.available ? "Rendering is offline on this server" : undefined} className="h-10 px-4 sm:px-5">
                      {starting ? "Starting…" : `Create reel · ${cost}`}
                    </StudioButton>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </Workspace>

      <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={onPick} />
    </div>
  );
}
