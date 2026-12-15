"use client";

import Link from "next/link";
import { useCallback, useImperativeHandle, useRef, useState, type DragEvent, type ReactNode, type Ref } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Clapperboard,
  Film,
  ImagePlus,
  Layers,
  Plus,
  Shirt,
  SlidersHorizontal,
  Trash2,
  Upload,
  UserRound,
} from "lucide-react";
import { ErrorState } from "@/components/ui/EmptyState";
import { Photo } from "@/components/ui/Photo";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthProvider";
import { assetUrl } from "@/lib/api/config";
import { cn, formatRupee } from "@/lib/utils";
import { brandApi } from "../api";
import { useReadyPanel } from "../BrandPanelProvider";
import type { BrandReel, MotionPreset, ProductItem, ReelStyle } from "../types";
import { GarmentSearch, useGarmentPicker } from "../useGarmentPicker";
import { errorMessage } from "../useResource";
import { cameraKind } from "./motion";
import type { Move } from "./PhonePreview";
import { STYLE_COVER } from "./samples";
import { Chip, Hint, IconButton, MediaBadge, Pane, Section, StudioButton, StudioInput, StudioTextArea, Switcher, pickRing, useDismiss } from "./studio-ui";

/** One outfit lined up for the reel, from the catalog, a model shoot or an upload. */
export type Clip = {
  key: string;
  image: string;
  label: string;
  caption: string;
  garmentId?: string;
  upload?: { dataUrl: string; name: string };
  /** The camera move for this outfit alone; left out, the style picks it. */
  presetId?: string;
};

export const clipOfProduct = (p: ProductItem): Clip => ({ key: `p-${p.id}`, image: p.images?.[0] ?? "", label: p.title.slice(0, 60), caption: formatRupee(p.price), garmentId: p.id });

/** The move the server gives outfit `i` when the brand leaves it to the style (presetForShot in reel-styles.ts). */
export function autoPresetId(style: ReelStyle | undefined, i: number, known: MotionPreset[]) {
  const ids = style?.presetIds ?? [];
  for (let k = 0; k < ids.length; k += 1) {
    const id = ids[(i + k) % ids.length];
    if (!known.length || known.some((p) => p.id === id)) return id;
  }
  return known[0]?.id;
}

const MOVE_BY_CAMERA: Record<string, Move> = { orbit: "orbit", dolly: "push", track: "rise", turn: "pull", sway: "drift" };
/** The preview stand-in for a preset's camera: read from its words, like the motion tiles. */
export const moveOf = (p: MotionPreset | undefined): Move => (p ? (MOVE_BY_CAMERA[cameraKind(`${p.cameraMovement} ${p.name}`)] ?? "drift") : "drift");
const MOVE_ANIMATION: Record<Move, string> = { drift: "reel-drift", push: "move-push", pull: "move-pull", rise: "move-rise", orbit: "move-orbit" };

// ─── Add outfits ─────────────────────────────────────────────────────────────

type Source = "catalog" | "shoots";

/** Where outfits come from: the catalog (or a whole collection at once), the brand's model shoots, or photos. */
export function MediaPane({
  area,
  className,
  shoots,
  shootsLoading,
  added,
  count,
  max,
  onAdd,
  onUpload,
  onFiles,
  onError,
}: {
  area: string;
  className?: string;
  shoots: { id: string; imageUrl: string; modelLabel: string }[];
  shootsLoading: boolean;
  added: Set<string>;
  count: number;
  max: number;
  onAdd: (c: Clip) => void;
  onUpload: () => void;
  onFiles: (files: File[]) => void;
  onError: (message: string) => void;
}) {
  const { token } = useAuth();
  const { products, facets } = useReadyPanel();
  const picker = useGarmentPicker();
  const [source, setSource] = useState<Source>(products.length ? "catalog" : "shoots");
  const [filling, setFilling] = useState("");
  const [dropping, setDropping] = useState(false);
  const full = count >= max;
  const collections = (facets?.collections ?? []).filter((c) => c.count > 0).slice(0, 8);

  /** A whole collection in one go: its newest pieces, in order, until the reel is full. */
  const fill = async (name: string) => {
    if (!token || full) return;
    setFilling(name);
    try {
      const page = await brandApi.catalogPage(token, { collection: name }, { limit: max });
      const pieces = page.items.filter((p) => p.images?.[0]);
      if (!pieces.length) onError(`Nothing in ${name} has a photo yet.`);
      pieces.forEach((p) => onAdd(clipOfProduct(p)));
    } catch (e) {
      onError(errorMessage(e));
    } finally {
      setFilling("");
    }
  };

  const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer.types).includes("Files");

  return (
    <div
      data-area={area}
      className={cn("relative flex min-h-0 flex-col", className)}
      onDragOver={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        setDropping(true);
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setDropping(false)}
      onDrop={(e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        setDropping(false);
        onFiles(Array.from(e.dataTransfer.files));
      }}
    >
      <Pane
        className="min-h-0 flex-1"
        title="Outfits"
        meta={`${count}/${max}`}
        actions={
          <button type="button" onClick={onUpload} disabled={full} className="flex h-8 items-center gap-1.5 rounded-full border border-edge bg-field px-3 text-xs font-medium text-fg transition-colors hover:border-fg-3 disabled:opacity-40">
            <Upload className="size-3.5" aria-hidden /> Upload
          </button>
        }
        bodyClassName="space-y-4 p-4"
      >
        <Switcher<Source>
          label="Add from"
          value={source}
          onChange={setSource}
          className="w-full [&>button]:flex-1 [&>button]:justify-center"
          options={[
            { id: "catalog", label: <><Shirt className="size-3.5" aria-hidden /> Catalog</> },
            { id: "shoots", label: <><UserRound className="size-3.5" aria-hidden /> Model shoots</> },
          ]}
        />

        {source === "catalog" ? (
          products.length === 0 ? (
            <Empty icon={Shirt} title="No garments yet" text="Upload photos instead, or add pieces in Catalog." />
          ) : (
            <>
              <GarmentSearch picker={picker} />
              {collections.length > 0 && !picker.hasSearch && (
                <Section label="Fill from a collection">
                  <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
                    {collections.map((c) => (
                      <Chip key={c.name} on={false} onClick={() => void fill(c.name)} disabled={full || Boolean(filling)} className="h-8 shrink-0 px-3 text-xs">
                        <Layers className="size-3.5" aria-hidden />
                        <span className="max-w-[140px] truncate">{c.name}</span>
                        <span className="text-fg-3 tabular-nums">{filling === c.name ? "…" : c.count}</span>
                      </Chip>
                    ))}
                  </div>
                </Section>
              )}
              <TileGrid>
                {picker.list.slice(0, 60).map((p) => {
                  const on = added.has(`p-${p.id}`);
                  const image = p.images?.[0] ?? "";
                  return (
                    <li key={p.id}>
                      <PickTile image={image} title={p.title} sub={formatRupee(p.price)} on={on} disabled={(full && !on) || !image} onClick={() => onAdd(clipOfProduct(p))} />
                    </li>
                  );
                })}
              </TileGrid>
            </>
          )
        ) : shootsLoading ? (
          <TileGrid>
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i}>
                <Skeleton className="aspect-3/4 rounded-xl" />
              </li>
            ))}
          </TileGrid>
        ) : shoots.length === 0 ? (
          <Empty icon={ImagePlus} title="No model shoots yet" text="Shoot your outfits on your own models in Model shoot, then use them here." />
        ) : (
          <TileGrid>
            {shoots.slice(0, 60).map((s) => {
              const key = `s-${s.id}`;
              const on = added.has(key);
              return (
                <li key={s.id}>
                  <PickTile image={s.imageUrl} title={s.modelLabel} on={on} disabled={full && !on} onClick={() => onAdd({ key, image: s.imageUrl, label: "", caption: "" })} />
                </li>
              );
            })}
          </TileGrid>
        )}
      </Pane>

      {dropping && (
        <div className="pointer-events-none absolute inset-2 z-20 grid place-items-center rounded-2xl border-2 border-dashed border-pick bg-panel/90 text-center">
          <span className="space-y-1">
            <Upload className="mx-auto size-6 text-fg" aria-hidden />
            <span className="block text-sm font-semibold text-fg">Drop photos to add them</span>
            <span className="block text-xs text-fg-3">{full ? "The reel is full" : `Room for ${max - count} more`}</span>
          </span>
        </div>
      )}
    </div>
  );
}

function TileGrid({ children }: { children: ReactNode }) {
  return <ul className="grid grid-cols-[repeat(auto-fill,minmax(92px,1fr))] gap-x-2.5 gap-y-3">{children}</ul>;
}

function PickTile({ image, title, sub, on, disabled, onClick }: { image: string; title: string; sub?: string; on: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} disabled={on || disabled} title={title} aria-pressed={on} className="group block w-full text-left disabled:cursor-default">
      <span className={cn("relative block aspect-3/4 overflow-hidden rounded-xl bg-field transition", pickRing(on), disabled && !on && "opacity-40")}>
        {image ? <Photo src={image} alt="" className="object-top" /> : <Shirt className="absolute inset-0 m-auto size-5 text-fg-3" aria-hidden />}
        <span
          className={cn(
            "absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full transition",
            on ? "bg-pick text-ink-strong" : "bg-black/55 text-snow opacity-0 backdrop-blur-sm group-hover:opacity-100 [@media(hover:none)]:opacity-100"
          )}
        >
          {on ? <Check className="size-3.5" aria-hidden /> : <Plus className="size-3.5" aria-hidden />}
        </span>
      </span>
      <span className="mt-1.5 block truncate text-[11px] font-medium text-fg-2">{title}</span>
      {sub && <span className="block truncate text-[10px] text-fg-3 tabular-nums">{sub}</span>}
    </button>
  );
}

function Empty({ icon: Icon, title, text, children }: { icon: typeof Shirt; title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
      <Icon className="size-6 text-fg-3" strokeWidth={1.6} aria-hidden />
      <p className="text-sm font-semibold text-fg">{title}</p>
      {text && <p className="max-w-[260px] text-xs text-fg-3">{text}</p>}
      {children}
    </div>
  );
}

// ─── The reel as a whole ─────────────────────────────────────────────────────

const LENGTHS: Record<number, { name: string; use: string }> = {
  15: { name: "Teaser", use: "Stories and ads" },
  30: { name: "Reel", use: "The Reels sweet spot" },
  45: { name: "Lookbook", use: "The full collection" },
};

/** Settings ideas that fill the direction box in one tap. */
const DIRECTIONS = ["Golden hour on a palace terrace", "Clean white studio, soft shadows", "Rain-washed city street at dusk", "Candle-lit courtyard at night"];

export function StylePane({
  area,
  className,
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
  count,
  title,
  onTitle,
  titlePlaceholder,
  prompt,
  onPrompt,
}: {
  area: string;
  className?: string;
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
  count: number;
  title: string;
  onTitle: (v: string) => void;
  titlePlaceholder: string;
  prompt: string;
  onPrompt: (v: string) => void;
}) {
  return (
    <Pane area={area} className={className} title="Style" meta={style?.name} bodyClassName="space-y-6 p-4">
      <Section label="Look">
        {stylesStatus === "loading" ? (
          <div className="grid grid-cols-2 gap-2.5">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="aspect-5/4 rounded-xl" />
            ))}
          </div>
        ) : stylesStatus === "error" ? (
          <ErrorState message={stylesError} onRetry={onRetry} className="py-6" />
        ) : (
          <div role="radiogroup" aria-label="Reel look" className="grid grid-cols-2 gap-2.5">
            {styles.map((s) => {
              const on = style?.id === s.id;
              return (
                <button key={s.id} type="button" role="radio" aria-checked={on} onClick={() => onStyle(s.id)} title={s.description} className="group text-left">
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
        {style && <Hint>{style.description}</Hint>}
      </Section>

      <Section label="Length" meta={count ? `${Math.round(runtime)}s with ${count} ${count === 1 ? "outfit" : "outfits"}` : undefined}>
        <div role="radiogroup" aria-label="Reel length" className="grid grid-cols-3 gap-2">
          {lengths.map((sec) => {
            const on = lengthSec === sec;
            const info = LENGTHS[sec] ?? { name: `${sec}s`, use: "" };
            return (
              <button
                key={sec}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => onLength(sec)}
                className={cn("rounded-xl border bg-field px-3 py-2.5 text-left transition", on ? "border-transparent ring-2 ring-pick" : "border-edge hover:border-fg-3")}
              >
                <span className="block text-lg font-semibold leading-tight tracking-tight text-fg tabular-nums">
                  {sec}
                  <span className="text-sm font-medium text-fg-3">s</span>
                </span>
                <span className="block text-[11px] font-medium text-fg">{info.name}</span>
                <span className="block truncate text-[10px] text-fg-3">{info.use}</span>
              </button>
            );
          })}
        </div>
      </Section>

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
    </Pane>
  );
}

// ─── One outfit ──────────────────────────────────────────────────────────────

export function ClipPane({
  area,
  className,
  clip,
  index,
  count,
  each,
  moves,
  autoId,
  onPatch,
  onShift,
  onRemove,
  onAdd,
}: {
  area: string;
  className?: string;
  clip: Clip | null;
  index: number;
  count: number;
  each: number;
  moves: MotionPreset[];
  autoId: string | undefined;
  onPatch: (changes: Partial<Clip>) => void;
  onShift: (by: number) => void;
  onRemove: () => void;
  onAdd: () => void;
}) {
  if (!clip) {
    return (
      <Pane area={area} className={className} title="Outfit" bodyClassName="grid place-items-center">
        <Empty icon={SlidersHorizontal} title={count ? "Pick an outfit in the timeline" : "No outfits yet"} text={count ? "Its on-screen text and camera move are set here." : "A reel takes 3 to 5."}>
          {!count && (
            <StudioButton variant="secondary" onClick={onAdd} className="mt-2 h-9 px-4">
              <Plus className="size-4" aria-hidden /> Add outfits
            </StudioButton>
          )}
        </Empty>
      </Pane>
    );
  }

  const auto = moves.find((m) => m.id === autoId);
  return (
    <Pane
      area={area}
      className={className}
      title={`Outfit ${index + 1}`}
      meta={`of ${count} · ${each.toFixed(1)}s`}
      actions={
        <>
          <IconButton label="Move earlier" disabled={index === 0} onClick={() => onShift(-1)}>
            <ArrowLeft className="size-4" aria-hidden />
          </IconButton>
          <IconButton label="Move later" disabled={index === count - 1} onClick={() => onShift(1)}>
            <ArrowRight className="size-4" aria-hidden />
          </IconButton>
          <IconButton label="Remove from the reel" onClick={onRemove} className="hover:text-red-300">
            <Trash2 className="size-4" aria-hidden />
          </IconButton>
        </>
      }
      bodyClassName="space-y-6 p-4"
    >
      <div className="flex gap-3">
        <span className="relative aspect-3/4 w-[76px] shrink-0 overflow-hidden rounded-xl bg-field ring-1 ring-edge">
          <Photo src={clip.image} alt="" className="object-top" />
        </span>
        <div className="min-w-0 flex-1 space-y-3">
          <StudioInput label="On-screen name" value={clip.label} onChange={(v) => onPatch({ label: v })} max={60} placeholder="e.g. Banarasi silk saree" />
          <StudioInput label="Second line" value={clip.caption} onChange={(v) => onPatch({ caption: v })} max={40} placeholder="e.g. ₹12,999 · New in" />
        </div>
      </div>

      <Section label="Camera move" meta="This outfit only">
        <div role="radiogroup" aria-label="Camera move" className="grid grid-cols-3 gap-x-2.5 gap-y-3">
          <MoveTile image={clip.image} name="Auto" sub={auto ? auto.name : "The style decides"} move={moveOf(auto)} on={!clip.presetId} onClick={() => onPatch({ presetId: undefined })} />
          {moves.map((m) => (
            <MoveTile key={m.id} image={clip.image} name={m.name} sub={m.badge} title={`${m.cameraMovement}. ${m.lighting}.`} move={moveOf(m)} on={clip.presetId === m.id} onClick={() => onPatch({ presetId: m.id })} />
          ))}
        </div>
      </Section>
    </Pane>
  );
}

/** A camera move shown on the outfit's own photo; it plays while hovered or chosen. */
function MoveTile({ image, name, sub, title, move, on, onClick }: { image: string; name: string; sub: string; title?: string; move: Move; on: boolean; onClick: () => void }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} title={title} className={cn("group min-w-0 text-left", on && "move-on")}>
      <span className={cn("relative block aspect-4/5 overflow-hidden rounded-xl bg-field transition", pickRing(on))}>
        <span className="move-demo absolute inset-0" style={{ ["--move" as string]: MOVE_ANIMATION[move] }}>
          <Photo src={image} alt="" className="object-top" />
        </span>
        {on && (
          <span className="absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full bg-pick text-ink-strong">
            <Check className="size-3" aria-hidden />
          </span>
        )}
      </span>
      <span className="mt-1.5 block truncate text-[11px] font-semibold text-fg">{name}</span>
      <span className="block truncate text-[10px] text-fg-3">{sub}</span>
    </button>
  );
}

// ─── Timeline ────────────────────────────────────────────────────────────────

export type TimelineHandle = { tick: (t: number) => void };

/**
 * The reel end to end, to scale: opening card, every outfit, closing card, and the time a short
 * line-up leaves unfilled. A playhead follows the preview; outfits can be dragged into a new order.
 */
export function Timeline({
  ref,
  clips,
  each,
  intro,
  outro,
  target,
  selected,
  live,
  canAdd,
  onSelect,
  onSeek,
  onReorder,
  onAdd,
  className,
}: {
  ref?: Ref<TimelineHandle>;
  clips: Clip[];
  each: number;
  intro: number;
  outro: number;
  target: number;
  selected: string | null;
  /** Show the playhead (the preview is playing this line-up, not a finished reel). */
  live: boolean;
  canAdd: boolean;
  onSelect: (key: string) => void;
  onSeek: (at: number) => void;
  onReorder: (from: number, to: number) => void;
  onAdd: () => void;
  className?: string;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLSpanElement>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const total = intro + outro + clips.length * each;
  const short = clips.length > 0 ? target - total : 0;
  const count = clips.length;

  // Moves the playhead straight on the DOM: once a frame, without re-rendering the editor.
  useImperativeHandle(
    ref,
    () => ({
      tick(t: number) {
        const track = trackRef.current;
        const head = headRef.current;
        if (!track || !head) return;
        const secs = [intro, ...Array.from({ length: count }, () => each), outro];
        let at = 0;
        for (let i = 0; i < secs.length; i += 1) {
          if (t < at + secs[i] || i === secs.length - 1) {
            const seg = track.querySelector<HTMLElement>(`[data-seg="${i}"]`);
            if (!seg) return;
            const frac = Math.min(1, Math.max(0, (t - at) / (secs[i] || 1)));
            head.style.transform = `translateX(${seg.offsetLeft + frac * seg.offsetWidth}px)`;
            return;
          }
          at += secs[i];
        }
      },
    }),
    [intro, outro, each, count]
  );

  const card = "flex min-w-9 items-center justify-center rounded-lg bg-field-hi text-[10px] font-medium text-fg-2 transition-colors hover:text-fg";

  return (
    <div className={cn("min-w-0", className)}>
      <div ref={trackRef} className="relative flex h-12 gap-[3px] rounded-xl border border-edge bg-field p-[3px] md:h-14">
        <button type="button" data-seg={0} onClick={() => onSeek(0)} className={card} style={{ flex: `${intro} 1 0` }} title="Opening card: your logo and name">
          Intro
        </button>
        {clips.map((c, i) => (
          <button
            key={c.key}
            type="button"
            data-seg={i + 1}
            draggable
            onDragStart={(e) => {
              setDragFrom(i);
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", c.key);
            }}
            onDragOver={(e) => {
              if (dragFrom === null) return;
              e.preventDefault();
              e.dataTransfer.dropEffect = "move";
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (dragFrom !== null && dragFrom !== i) onReorder(dragFrom, i);
              setDragFrom(null);
            }}
            onDragEnd={() => setDragFrom(null)}
            onClick={() => onSelect(c.key)}
            aria-label={`Outfit ${i + 1}${c.label ? `: ${c.label}` : ""}`}
            aria-pressed={selected === c.key}
            className={cn(
              "relative min-w-10 cursor-grab overflow-hidden rounded-lg bg-field-hi transition active:cursor-grabbing",
              selected === c.key ? "z-10 ring-2 ring-pick" : "hover:brightness-110",
              dragFrom === i && "opacity-40"
            )}
            style={{ flex: `${each} 1 0` }}
          >
            <Photo src={c.image} alt="" className="pointer-events-none object-[50%_20%]" />
            <MediaBadge className="absolute left-1 top-1 px-1">{i + 1}</MediaBadge>
            <MediaBadge className="absolute bottom-1 right-1 hidden px-1 sm:block">{each.toFixed(1)}s</MediaBadge>
          </button>
        ))}
        {canAdd && (
          <button type="button" onClick={onAdd} aria-label="Add an outfit" className="flex w-10 shrink-0 items-center justify-center rounded-lg border border-dashed border-fg-3/50 text-fg-2 transition-colors hover:border-fg-2 hover:text-fg md:w-12">
            <Plus className="size-4" aria-hidden />
          </button>
        )}
        <button type="button" data-seg={clips.length + 1} onClick={() => onSeek(total - outro + 0.01)} className={card} style={{ flex: `${outro} 1 0` }} title="Closing card: where to shop">
          Shop
        </button>
        {short > 0.5 && (
          <span className="flex min-w-12 items-center justify-center rounded-lg border border-dashed border-edge text-[10px] text-fg-3 tabular-nums" style={{ flex: `${short} 1 0` }} title={`${Math.round(short)}s short of ${target}s`}>
            −{Math.round(short)}s
          </span>
        )}
        <span ref={headRef} aria-hidden className={cn("pointer-events-none absolute inset-y-0 left-0 z-20 w-0.5 rounded-full bg-pick shadow-[0_0_0_1px_rgba(0,0,0,0.25)]", !live && "hidden")} />
      </div>
    </div>
  );
}

// ─── Player extras ───────────────────────────────────────────────────────────

/** The brand's latest reels, to open one in the preview; the library manages them all. */
export function RecentReels({ reels, openId, onOpen }: { reels: BrandReel[]; openId: string | null; onOpen: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  const busy = reels.some((r) => r.status === "RENDERING" || r.status === "COMPOSING");

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex h-8 items-center gap-1.5 rounded-full border border-edge bg-field px-3 text-xs font-medium text-fg-2 transition-colors hover:border-fg-3 hover:text-fg"
      >
        <Film className="size-3.5" aria-hidden />
        Your reels
        {busy && <span className="size-1.5 animate-pulse rounded-full bg-gold" aria-label="One is being made" />}
      </button>
      {open && (
        <div className="absolute right-0 top-[calc(100%+6px)] z-40 w-72 rounded-2xl border border-edge bg-panel p-1.5 shadow-(--shadow-pop)">
          {reels.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-fg-3">Reels you make show up here.</p>
          ) : (
            <ul className="max-h-80 overflow-y-auto">
              {reels.slice(0, 6).map((r) => {
                const working = r.status === "RENDERING" || r.status === "COMPOSING";
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onOpen(r.id);
                        close();
                      }}
                      className={cn("flex w-full items-center gap-3 rounded-xl p-1.5 text-left transition-colors hover:bg-field", r.id === openId && "bg-field")}
                    >
                      <span className="relative aspect-9/16 w-9 shrink-0 overflow-hidden rounded-md bg-field-hi">
                        {r.shots[0] && <Photo src={r.shots[0].sourceImageUrl} alt="" className={cn("object-top", r.status !== "READY" && "brightness-50")} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-fg">{r.title}</span>
                        <span className={cn("block truncate text-[11px]", r.status === "FAILED" ? "text-gold" : "text-fg-3")}>
                          {working ? (r.status === "COMPOSING" ? "Stitching…" : `${r.shotsReady} of ${r.shotsTotal} clips ready`) : r.status === "FAILED" ? "Didn't work" : `${r.styleName} · ${r.durationSec}s`}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <Link href="/reels" onClick={close} className="mt-1 flex items-center justify-between rounded-xl border-t border-edge px-3 py-2.5 text-xs font-medium text-fg hover:bg-field">
            Manage all reels <ArrowUpRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      )}
    </div>
  );
}

export function EmptyPhone({ onAdd, brandName }: { onAdd: () => void; brandName: string }) {
  return (
    <button type="button" onClick={onAdd} className="flex size-full flex-col items-center justify-center gap-5 bg-ink-strong px-6 text-center">
      <span aria-hidden className="flex items-end gap-1.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className={cn("flex aspect-9/16 items-center justify-center rounded-lg border border-dashed", i === 1 ? "w-14 border-white/60" : "w-10 border-white/20")}>
            {i === 1 ? <Plus className="size-5 text-white" /> : <Shirt className="size-4 text-white/35" strokeWidth={1.5} />}
          </span>
        ))}
      </span>
      <span className="space-y-1.5">
        <span className="block text-sm font-semibold text-white">Your next reel</span>
        <span className="block text-[11px] text-white/60">Add 3–5 outfits. {brandName} opens and closes it.</span>
      </span>
    </button>
  );
}

/** A reel in progress or failed, over its own preview. */
export function ReelState({ reel }: { reel: BrandReel }) {
  const pct = reel.status === "COMPOSING" ? 100 : reel.shotsTotal ? Math.round((reel.shotsReady / reel.shotsTotal) * 100) : 0;
  if (reel.status === "FAILED") {
    return (
      <div role="alert" className="flex size-full flex-col items-center justify-center gap-2 bg-black/75 p-6 text-center">
        <AlertTriangle className="size-6 text-gold" aria-hidden />
        <p className="text-sm font-medium text-white">This reel didn&apos;t work</p>
        <p className="line-clamp-4 text-xs text-white/70">{reel.error}</p>
        {reel.refunded && <p className="text-xs text-green">{reel.credits} credits returned</p>}
      </div>
    );
  }
  return (
    <div role="status" className="flex size-full flex-col items-center justify-center gap-3 bg-black/60 p-6 text-center">
      <span className="relative flex size-14 items-center justify-center">
        <span className="absolute inset-0 animate-spin rounded-full border-2 border-white/25 border-t-white" />
        <Clapperboard className="size-5 text-white" aria-hidden />
      </span>
      <p className="text-sm font-medium text-white">{reel.status === "COMPOSING" ? "Stitching your reel" : `${reel.shotsReady} of ${reel.shotsTotal} clips ready`}</p>
      <p className="text-xs text-white/70">Keeps going if you leave</p>
      <span className="absolute inset-x-0 bottom-0 h-1 bg-white/15">
        <span className="block h-full bg-white transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </span>
    </div>
  );
}

/** What can be done with a finished reel, under the preview. */
export function ReelActions({ reel, onCopy, onShare, onNew }: { reel: BrandReel; onCopy: (url: string) => void; onShare: (r: BrandReel) => void; onNew: () => void }) {
  const file = `${reel.title.replace(/[^\w-]+/g, "-").toLowerCase()}.mp4`;
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-center gap-1.5">
      {reel.videoUrl ? (
        <a href={assetUrl(reel.videoUrl)} download={file} className="studio-primary inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-medium">
          Download
        </a>
      ) : (
        <span className="inline-flex h-9 cursor-not-allowed items-center rounded-full bg-field-hi px-4 text-xs font-medium text-fg-3" title="Sample reel">
          Download
        </span>
      )}
      <StudioButton variant="secondary" disabled={!reel.videoUrl} onClick={() => reel.videoUrl && onCopy(reel.videoUrl)} className="h-9 px-3.5 text-xs">
        Copy link
      </StudioButton>
      <StudioButton variant="secondary" disabled={!reel.videoUrl} onClick={() => onShare(reel)} className="h-9 px-3.5 text-xs">
        Post to story
      </StudioButton>
      <StudioButton variant="secondary" onClick={onNew} className="h-9 px-3.5 text-xs">
        <Plus className="size-3.5" aria-hidden /> New
      </StudioButton>
    </div>
  );
}
