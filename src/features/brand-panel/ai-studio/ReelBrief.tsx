"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Braces, Check, Copy, Download, Trash2 } from "lucide-react";
import { Photo } from "@/components/ui/Photo";
import { Skeleton } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/EmptyState";
import { cn } from "@/lib/utils";
import type { MotionPreset, ReelShotInput, ReelStyle } from "../types";
import type { Platform } from "./PhonePreview";
import type { Clip } from "./reel-parts";
import { STYLE_COVER } from "./samples";
import { Chip, IconButton, MediaBadge, StudioInput, StudioTextArea, pickRing } from "./studio-ui";

const round = (n: number) => Math.round(n * 10) / 10;

/** The body POST /brand/ai-studio/reels receives (uploads are stored first and sent as links). */
export type ReelRequest = { title?: string; styleId: string; shots: ReelShotInput[]; prompt?: string; lengthSec: number };

/**
 * The whole reel as one generator-neutral JSON document: the exact request the server receives, plus
 * the render plan derived from it (every stretch with its start, length, image, on-screen text and
 * camera move). An external video model can be prompted from `plan`; an in-house renderer can play
 * it straight through.
 */
export function buildReelBrief({
  brand,
  style,
  lengthSec,
  platform,
  title,
  prompt,
  clips,
  each,
  moves,
  autoId,
  outroLine,
}: {
  brand: { name: string; handle: string; site: string; logo?: string };
  style: ReelStyle;
  lengthSec: number;
  platform: Platform;
  title: string;
  prompt: string;
  clips: Clip[];
  each: number;
  moves: MotionPreset[];
  autoId: (i: number) => string | undefined;
  outroLine: string;
}) {
  const request: ReelRequest = {
    ...(title.trim() ? { title: title.trim() } : {}),
    styleId: style.id,
    shots: clips.map((c) => {
      const text = { ...(c.label.trim() ? { label: c.label.trim() } : {}), ...(c.caption.trim() ? { caption: c.caption.trim() } : {}), ...(c.presetId ? { presetId: c.presetId } : {}) };
      if (c.garmentId) return { garmentId: c.garmentId, ...text };
      return { customImageUrl: c.upload ? `upload://${c.upload.name}` : c.image, ...text };
    }),
    ...(prompt.trim() ? { prompt: prompt.trim() } : {}),
    lengthSec,
  };

  let at = style.introSec;
  const shots = clips.map((c, i) => {
    const id = c.presetId ?? autoId(i);
    const m = moves.find((x) => x.id === id);
    const shot = {
      index: i + 1,
      start: round(at),
      duration: round(each),
      source: c.garmentId ? { type: "catalog", garmentId: c.garmentId, image: c.image } : c.upload ? { type: "upload", file: c.upload.name } : { type: "image", url: c.image },
      text: { title: c.label.trim() || null, subtitle: c.caption.trim() || null },
      camera: m ? { presetId: m.id, name: m.name, movement: m.cameraMovement, lighting: m.lighting, chosenBy: c.presetId ? "brand" : "style" } : null,
    };
    at += each;
    return shot;
  });

  return {
    schema: "threadflank.reel-brief/v1",
    request,
    plan: {
      output: { aspectRatio: "9:16", container: "mp4", targetSec: lengthSec, plannedSec: round(at + style.outroSec) },
      platform,
      brand,
      look: { id: style.id, name: style.name, description: style.description },
      caption: title.trim() || null,
      direction: prompt.trim() || null,
      timeline: [
        { kind: "intro", start: 0, duration: style.introSec, content: "Brand logo and name" },
        ...shots.map((s) => ({ kind: "outfit", ...s })),
        { kind: "outro", start: round(at), duration: style.outroSec, line: outroLine, site: brand.site },
      ],
    },
  };
}

const LENGTHS: Record<number, { name: string; use: string }> = {
  15: { name: "Teaser", use: "Stories and ads" },
  30: { name: "Reel", use: "The Reels sweet spot" },
  45: { name: "Lookbook", use: "The full collection" },
};
const DIRECTIONS = ["Golden hour on a palace terrace", "Clean white studio, soft shadows", "Rain-washed city street at dusk", "Candle-lit courtyard at night"];

/** One numbered block of the brief: a step label over its fields. */
function Block({ n, title, meta, children }: { n: number; title: string; meta?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 border-b border-edge px-4 py-5 last:border-b-0">
      <header className="flex items-center gap-2.5">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-edge text-[11px] font-semibold text-fg tabular-nums">{n}</span>
        <h3 className="text-sm font-semibold text-fg">{title}</h3>
        {meta && <span className="truncate text-xs text-fg-3 tabular-nums">{meta}</span>}
      </header>
      {children}
    </section>
  );
}

/** The AI brief: everything the reel is generated from, as a form, with the request it becomes. */
export function BriefForm({
  clips,
  each,
  moves,
  autoId,
  onPatch,
  onShift,
  onRemove,
  styles,
  stylesStatus,
  stylesError,
  onRetry,
  style,
  onStyle,
  lengths,
  lengthSec,
  onLength,
  runtime,
  title,
  onTitle,
  titlePlaceholder,
  prompt,
  onPrompt,
  brief,
}: {
  clips: Clip[];
  each: number;
  moves: MotionPreset[];
  autoId: (i: number) => string | undefined;
  onPatch: (key: string, changes: Partial<Clip>) => void;
  onShift: (i: number, by: number) => void;
  onRemove: (key: string) => void;
  styles: ReelStyle[];
  stylesStatus: "loading" | "ready" | "error";
  stylesError: string;
  onRetry: () => void;
  style: ReelStyle | undefined;
  onStyle: (id: string) => void;
  lengths: number[];
  lengthSec: number;
  onLength: (sec: number) => void;
  runtime: number;
  title: string;
  onTitle: (v: string) => void;
  titlePlaceholder: string;
  prompt: string;
  onPrompt: (v: string) => void;
  brief: object | null;
}) {
  return (
    <div>
      <Block n={1} title="Outfits" meta={`${clips.length} · ${each.toFixed(1)}s each`}>
        <ol className="space-y-2">
          {clips.map((c, i) => {
            const auto = moves.find((m) => m.id === autoId(i));
            return (
              <li key={c.key} className="flex gap-3 rounded-xl border border-edge bg-field p-2.5">
                <span className="relative aspect-3/4 w-16 shrink-0 overflow-hidden rounded-lg bg-field-hi">
                  <Photo src={c.image} alt="" className="object-top" />
                  <MediaBadge className="absolute left-1 top-1 px-1">{i + 1}</MediaBadge>
                </span>
                <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
                  <StudioInput label="On-screen name" value={c.label} onChange={(v) => onPatch(c.key, { label: v })} max={60} placeholder="e.g. Banarasi silk saree" />
                  <StudioInput label="Second line" value={c.caption} onChange={(v) => onPatch(c.key, { caption: v })} max={40} placeholder="e.g. ₹12,999 · New in" />
                  <label className="block space-y-1.5">
                    <span className="block text-xs font-medium text-fg-2">Camera move</span>
                    <select
                      value={c.presetId ?? ""}
                      onChange={(e) => onPatch(c.key, { presetId: e.target.value || undefined })}
                      className="h-10 w-full rounded-xl border px-3 text-sm outline-none [&>option]:bg-panel"
                    >
                      <option value="">Auto{auto ? ` (${auto.name})` : ""}</option>
                      {moves.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="flex shrink-0 flex-col items-center gap-0.5">
                  <IconButton label="Move up" disabled={i === 0} onClick={() => onShift(i, -1)}>
                    <ArrowUp className="size-4" aria-hidden />
                  </IconButton>
                  <IconButton label="Move down" disabled={i === clips.length - 1} onClick={() => onShift(i, 1)}>
                    <ArrowDown className="size-4" aria-hidden />
                  </IconButton>
                  <IconButton label="Remove" onClick={() => onRemove(c.key)} className="hover:text-red-300">
                    <Trash2 className="size-4" aria-hidden />
                  </IconButton>
                </div>
              </li>
            );
          })}
        </ol>
      </Block>

      <Block n={2} title="Look" meta={style?.name}>
        {stylesStatus === "loading" ? (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="aspect-5/3 rounded-xl" />
            ))}
          </div>
        ) : stylesStatus === "error" ? (
          <ErrorState message={stylesError} onRetry={onRetry} className="py-6" />
        ) : (
          <div role="radiogroup" aria-label="Reel look" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {styles.map((s) => {
              const on = style?.id === s.id;
              return (
                <button key={s.id} type="button" role="radio" aria-checked={on} onClick={() => onStyle(s.id)} title={s.description} className="text-left">
                  <span className={cn("relative block aspect-5/3 overflow-hidden rounded-xl bg-field transition", pickRing(on))}>
                    <Photo src={STYLE_COVER[s.id] ?? ""} alt="" className="object-[50%_22%]" />
                    <MediaBadge className="absolute bottom-1.5 left-1.5">{s.badge}</MediaBadge>
                    {on && (
                      <span className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-pick text-ink-strong">
                        <Check className="size-3" aria-hidden />
                      </span>
                    )}
                  </span>
                  <span className="mt-1.5 block truncate text-xs font-semibold text-fg">{s.name}</span>
                </button>
              );
            })}
          </div>
        )}
        {style && <p className="text-xs text-fg-3">{style.description}</p>}
      </Block>

      <Block n={3} title="Length" meta={`${Math.round(runtime)}s planned`}>
        <div role="radiogroup" aria-label="Reel length" className="grid grid-cols-3 gap-2 sm:max-w-md">
          {lengths.map((sec) => {
            const on = lengthSec === sec;
            const info = LENGTHS[sec] ?? { name: `${sec}s`, use: "" };
            return (
              <button key={sec} type="button" role="radio" aria-checked={on} onClick={() => onLength(sec)} className={cn("rounded-xl border bg-field px-3 py-2.5 text-left transition", on ? "border-transparent ring-2 ring-pick" : "border-edge hover:border-fg-3")}>
                <span className="block text-lg font-semibold leading-tight text-fg tabular-nums">
                  {sec}
                  <span className="text-sm font-medium text-fg-3">s</span>
                </span>
                <span className="block text-[11px] font-medium text-fg">{info.name}</span>
                <span className="block truncate text-[10px] text-fg-3">{info.use}</span>
              </button>
            );
          })}
        </div>
      </Block>

      <Block n={4} title="Caption and direction">
        <div className="grid gap-4 lg:grid-cols-2">
          <StudioInput label="Caption" value={title} onChange={onTitle} max={80} placeholder={titlePlaceholder} />
          <div className="space-y-2.5">
            <StudioTextArea label="Setting and mood (optional)" value={prompt} onChange={onPrompt} max={300} placeholder="Where it's shot and how it feels, for every outfit" />
            <div className="flex flex-wrap gap-1.5">
              {DIRECTIONS.map((d) => (
                <Chip key={d} on={prompt === d} onClick={() => onPrompt(prompt === d ? "" : d)} className="h-7 px-2.5 text-[11px]">
                  {d}
                </Chip>
              ))}
            </div>
          </div>
        </div>
      </Block>

      {brief && (
        <Block n={5} title="Request" meta="JSON">
          <BriefJson brief={brief} />
        </Block>
      )}
    </div>
  );
}

/** The brief as JSON: folded by default, with copy and download for other tools and renderers. */
function BriefJson({ brief }: { brief: object }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const text = JSON.stringify(brief, null, 2);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked: download still works */
    }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "reel-brief.json" });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="overflow-hidden rounded-xl border border-edge bg-field">
      <div className="flex items-center gap-2 px-3 py-2">
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs font-medium text-fg">
          <Braces className="size-3.5 shrink-0 text-fg-3" aria-hidden />
          <span className="truncate">{open ? "Hide" : "Show"} reel-brief.json</span>
          <span className="hidden truncate text-fg-3 sm:inline">· request sent to the server + render plan</span>
        </button>
        <IconButton label={copied ? "Copied" : "Copy JSON"} onClick={() => void copy()}>
          {copied ? <Check className="size-4 text-green" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        </IconButton>
        <IconButton label="Download JSON" onClick={download}>
          <Download className="size-4" aria-hidden />
        </IconButton>
      </div>
      {open && <pre className="scroll-area max-h-80 overflow-auto border-t border-edge px-3 py-2.5 font-mono text-[11px] leading-relaxed text-fg-2">{text}</pre>}
    </div>
  );
}
