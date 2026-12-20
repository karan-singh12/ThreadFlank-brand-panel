"use client";

import Link from "next/link";
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type DragEvent, type ReactNode, type Ref } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Clapperboard,
  Download,
  Film,
  ImagePlus,
  Layers,
  Link2,
  Plus,
  Search,
  Send,
  Shirt,
  SlidersHorizontal,
  Tag,
  Trash2,
  Upload,
  UserRound,
  X,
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
import { useGarmentPicker } from "../useGarmentPicker";
import { errorMessage } from "../useResource";
import { cameraKind } from "./motion";
import type { Move } from "./PhonePreview";
import { STYLE_COVER } from "./samples";
import { Chip, Hint, IconButton, MediaBadge, Pane, Section, StudioButton, StudioInput, StudioTextArea, pickRing, useDismiss } from "./studio-ui";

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

type Source = "catalog" | "shoots" | "upload";
type Narrow = { collection: string; category: string };
const NO_NARROW: Narrow = { collection: "", category: "" };

/**
 * Where outfits come from: the catalog, the brand's model shoots, or photos. The catalog is searched
 * and narrowed by collection or category from one Filter menu; a narrowed collection can be added whole.
 */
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
  uploads = [],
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
  /** Photos uploaded into this reel, shown under the Upload tab. */
  uploads?: Clip[];
}) {
  const { token } = useAuth();
  const { products, facets } = useReadyPanel();
  const picker = useGarmentPicker();
  const [source, setSource] = useState<Source>(products.length ? "catalog" : "shoots");
  const [narrow, setNarrow] = useState<Narrow>(NO_NARROW);
  const [filling, setFilling] = useState("");
  const [dropping, setDropping] = useState(false);
  const full = count >= max;
  const collections = (facets?.collections ?? []).filter((c) => c.count > 0);
  const categories = (facets?.categories ?? []).filter((c) => c.count > 0);

  // Narrowed: the server answers for the collection / category (and the search, if any).
  const narrowed = Boolean(narrow.collection || narrow.category);
  const q = picker.query.trim();
  const key = `${q}|${narrow.collection}|${narrow.category}`;
  const [found, setFound] = useState<{ key: string; items: ProductItem[] } | null>(null);
  useEffect(() => {
    if (!narrowed || !token) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      brandApi
        .catalogPage(token, { q, collection: narrow.collection || undefined, category: narrow.category || undefined }, { limit: 60, signal: controller.signal })
        .then((page) => setFound({ key, items: page.items }))
        .catch(() => !controller.signal.aborted && setFound({ key, items: [] }));
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [narrowed, token, q, narrow.collection, narrow.category, key]);
  const list: ProductItem[] | null = narrowed ? (found?.key === key ? found.items : null) : picker.searching ? null : picker.list;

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
      {/* Not a scroller of its own: the studio's workspace column scrolls. A second scroller inside it
          (with overscroll contained) caught the mouse wheel on desktop and the list would not move. */}
      <Pane
        className="min-h-0 flex-1"
        bodyClassName="space-y-4 overflow-visible p-4"
      >
        {/* Where from: plain text tabs with an underline, crisp rather than a second pill track. */}
        <div role="tablist" aria-label="Add from" className="-mx-4 -mt-4 flex border-b border-edge px-4">
          {([
            { id: "catalog", label: "Catalog", icon: Shirt },
            { id: "shoots", label: "Model shoots", icon: UserRound },
            { id: "upload", label: "Upload", icon: Upload },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={source === t.id}
              onClick={() => setSource(t.id)}
              className={cn(
                "relative flex h-11 items-center gap-1.5 px-3 text-[13px] font-medium transition-colors first:pl-0",
                source === t.id ? "text-fg after:absolute after:inset-x-3 after:bottom-[-1px] after:h-0.5 after:rounded-full after:bg-fg first:after:left-0" : "text-fg-3 hover:text-fg"
              )}
            >
              <t.icon className="size-3.5" aria-hidden /> {t.label}
            </button>
          ))}
        </div>

        {source === "catalog" ? (
          products.length === 0 ? (
            <Empty icon={Shirt} title="No garments yet" text="Upload photos instead, or add pieces in Catalog." />
          ) : (
            <>
              <div className="flex items-center gap-2">
                <label className="relative block min-w-0 flex-1">
                  <span className="sr-only">Search your catalog</span>
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-fg-3" aria-hidden />
                  <input
                    type="search"
                    value={picker.query}
                    onChange={(e) => picker.setQuery(e.target.value)}
                    placeholder="Search your catalog by name or SKU"
                    className="h-10 w-full rounded-full border border-edge bg-field pl-10 pr-9 text-sm text-fg outline-none transition placeholder:text-fg-3 hover:border-fg-3 [&::-webkit-search-cancel-button]:hidden"
                  />
                  {picker.query && (
                    <button type="button" onClick={() => picker.setQuery("")} aria-label="Clear search" className="absolute right-1.5 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-fg-3 hover:text-fg">
                      <X className="size-4" aria-hidden />
                    </button>
                  )}
                </label>
                <FilterButton collections={collections} categories={categories} value={narrow} onChange={setNarrow} />
              </div>

              {narrowed && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {narrow.collection && (
                    <Chip on onClick={() => setNarrow((n) => ({ ...n, collection: "" }))} className="h-7 px-2.5 text-[11px]" aria-label={`Remove collection ${narrow.collection}`}>
                      <Layers className="size-3" aria-hidden /> {narrow.collection} <X className="size-3" aria-hidden />
                    </Chip>
                  )}
                  {narrow.category && (
                    <Chip on onClick={() => setNarrow((n) => ({ ...n, category: "" }))} className="h-7 px-2.5 text-[11px]" aria-label={`Remove category ${narrow.category}`}>
                      <Tag className="size-3" aria-hidden /> {narrow.category} <X className="size-3" aria-hidden />
                    </Chip>
                  )}
                  {narrow.collection && (
                    <button type="button" onClick={() => void fill(narrow.collection)} disabled={full || Boolean(filling)} className="ml-auto flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium text-fg transition-colors hover:bg-field-hi disabled:opacity-40">
                      <Plus className="size-3.5" aria-hidden /> {filling ? "Adding…" : "Add the collection"}
                    </button>
                  )}
                </div>
              )}

              {list === null ? (
                <CardGrid>
                  {Array.from({ length: 6 }, (_, i) => (
                    <li key={i}>
                      <Skeleton className="aspect-3/4 rounded-xl" />
                    </li>
                  ))}
                </CardGrid>
              ) : list.length === 0 ? (
                <Empty icon={Search} title="No garments match" text="Try another name or SKU, or clear the filter." />
              ) : (
                <CardGrid>
                  {list.slice(0, 60).map((p) => {
                    const on = added.has(`p-${p.id}`);
                    const image = p.images?.[0] ?? "";
                    return (
                      <li key={p.id}>
                        <PickCard image={image} title={p.title} sub={p.sku || formatRupee(p.price)} on={on} disabled={(full && !on) || !image} onClick={() => onAdd(clipOfProduct(p))} />
                      </li>
                    );
                  })}
                </CardGrid>
              )}
            </>
          )
        ) : source === "upload" ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={onUpload}
              disabled={full}
              className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-edge px-6 py-10 text-center transition-colors hover:border-fg-3 disabled:opacity-40"
            >
              <span className="flex size-11 items-center justify-center rounded-full bg-field-hi">
                <Upload className="size-5 text-fg" aria-hidden />
              </span>
              <span className="text-sm font-semibold text-fg">{full ? "The reel is full" : "Choose photos or drop them here"}</span>
              <span className="text-xs text-fg-3">JPG, PNG or WebP · one outfit per photo · {full ? `${max} of ${max} added` : `room for ${max - count} more`}</span>
            </button>
            {uploads.length > 0 && (
              <CardGrid>
                {uploads.map((u) => (
                  <li key={u.key}>
                    <PickCard image={u.image} title={u.upload?.name ?? "Photo"} sub="Uploaded" on disabled={false} onClick={() => undefined} />
                  </li>
                ))}
              </CardGrid>
            )}
          </div>
        ) : shootsLoading ? (
          <CardGrid>
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i}>
                <Skeleton className="aspect-3/4 rounded-xl" />
              </li>
            ))}
          </CardGrid>
        ) : shoots.length === 0 ? (
          <Empty icon={ImagePlus} title="No model shoots yet" text="Shoot your outfits on your own models in Model shoot, then use them here." />
        ) : (
          <CardGrid>
            {shoots.slice(0, 60).map((s) => {
              const key = `s-${s.id}`;
              const on = added.has(key);
              return (
                <li key={s.id}>
                  <PickCard image={s.imageUrl} title={s.modelLabel} sub="Model shoot" on={on} disabled={full && !on} onClick={() => onAdd({ key, image: s.imageUrl, label: "", caption: "" })} />
                </li>
              );
            })}
          </CardGrid>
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

/** One menu beside the search for every way to narrow the catalog: collection and category. */
function FilterButton({
  collections,
  categories,
  value,
  onChange,
}: {
  collections: { name: string; count: number }[];
  categories: { name: string; count: number }[];
  value: Narrow;
  onChange: (v: Narrow) => void;
}) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss<HTMLDivElement>(open, close);
  const active = (value.collection ? 1 : 0) + (value.category ? 1 : 0);

  const group = (label: string, field: keyof Narrow, items: { name: string; count: number }[], Icon: typeof Layers) =>
    items.length > 0 && (
      <div role="group" aria-label={label} className="py-1">
        <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-fg-3">{label}</p>
        {[{ name: "", count: 0 }, ...items].map((it) => {
          const on = value[field] === it.name;
          return (
            <button
              key={it.name || "all"}
              type="button"
              role="menuitemradio"
              aria-checked={on}
              onClick={() => onChange({ ...value, [field]: it.name })}
              className={cn("flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs transition-colors hover:bg-field", on ? "text-fg" : "text-fg-2")}
            >
              <Icon className="size-3.5 shrink-0 text-fg-3" aria-hidden />
              <span className="min-w-0 flex-1 truncate">{it.name || `All ${label.toLowerCase()}s`}</span>
              {it.name && <span className="text-[11px] text-fg-3 tabular-nums">{it.count}</span>}
              <Check className={cn("size-3.5 shrink-0", on ? "opacity-100" : "opacity-0")} aria-hidden />
            </button>
          );
        })}
      </div>
    );

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn(
          "flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors",
          active || open ? "border-fg-3 bg-field-hi text-fg" : "border-edge bg-field text-fg-2 hover:border-fg-3 hover:text-fg"
        )}
      >
        <SlidersHorizontal className="size-4" aria-hidden />
        <span className="hidden sm:inline">Filter</span>
        {active > 0 && <span className="flex size-5 items-center justify-center rounded-full bg-pick text-[10px] font-semibold text-ink-strong tabular-nums">{active}</span>}
        <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div role="menu" className="scroll-area absolute right-0 top-[calc(100%+6px)] z-40 max-h-96 w-72 overflow-y-auto rounded-2xl border border-edge bg-panel p-1.5 shadow-(--shadow-pop)">
          {collections.length === 0 && categories.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-fg-3">Add collections or categories in Catalog to filter here.</p>
          ) : (
            <>
              {group("Collection", "collection", collections, Layers)}
              {collections.length > 0 && categories.length > 0 && <div className="mx-3 border-t border-edge" />}
              {group("Category", "category", categories, Tag)}
            </>
          )}
          {active > 0 && (
            <button type="button" onClick={() => onChange(NO_NARROW)} className="mt-1 w-full rounded-xl border-t border-edge px-3 py-2.5 text-left text-xs font-medium text-fg hover:bg-field">
              Clear filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function CardGrid({ children }: { children: ReactNode }) {
  return <ul className="grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">{children}</ul>;
}

/** A pickable outfit: a tall photo over a footer with its name, SKU and an add button. */
function PickCard({ image, title, sub, on, disabled, onClick }: { image: string; title: string; sub?: string; on: boolean; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={on || disabled}
      title={title}
      aria-pressed={on}
      className={cn("group block w-full overflow-hidden rounded-xl border bg-field text-left transition disabled:cursor-default", on ? "border-transparent ring-2 ring-pick" : "border-edge hover:border-fg-3", disabled && !on && "opacity-40")}
    >
      <span className="relative block aspect-3/4 overflow-hidden bg-field-hi">
        {image ? <Photo src={image} alt="" className="object-top transition-transform duration-500 group-hover:scale-[1.03]" /> : <Shirt className="absolute inset-0 m-auto size-5 text-fg-3" aria-hidden />}
      </span>
      <span className="flex items-start gap-2 px-2.5 py-2">
        <span className="min-w-0 flex-1">
          {/* Two lines for long names; the button's title shows the whole name on hover. */}
          <span className="line-clamp-2 text-xs font-medium leading-snug text-fg">{title}</span>
          {sub && <span className="block truncate text-[11px] text-fg-3 tabular-nums">{sub}</span>}
        </span>
        <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full transition-colors", on ? "bg-pick text-ink-strong" : "border border-edge text-fg-2 group-hover:border-fg-3 group-hover:text-fg")}>
          {on ? <Check className="size-3.5" aria-hidden /> : <Plus className="size-3.5" aria-hidden />}
        </span>
      </span>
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
  onClose,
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
  /** Closes the settings and goes back to picking outfits. */
  onClose?: () => void;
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
          {onClose && (
            <IconButton label="Close" onClick={onClose}>
              <X className="size-4" aria-hidden />
            </IconButton>
          )}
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
        <div role="radiogroup" aria-label="Camera move" className="grid grid-cols-3 gap-x-2.5 gap-y-3 sm:grid-cols-[repeat(auto-fill,minmax(110px,1fr))]">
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

/** The phone before any outfit is added: switched on, with a lit wallpaper, not a dead black screen. */
export function EmptyPhone({ onAdd, brandName }: { onAdd: () => void; brandName: string }) {
  return (
    <button
      type="button"
      onClick={onAdd}
      className="group relative flex size-full flex-col items-center justify-center gap-5 overflow-hidden bg-[#0e1033] px-6 text-center"
    >
      {/* Wallpaper: violet light from the top, blue from the bottom corner, a soft sheen across */}
      <span aria-hidden className="absolute inset-0 bg-[radial-gradient(120%_60%_at_50%_-8%,rgba(102,69,235,0.6),transparent_68%),radial-gradient(95%_55%_at_100%_100%,rgba(31,143,255,0.3),transparent_66%),linear-gradient(180deg,#171a4a_0%,#0e1033_50%,#070920_100%)]" />
      <span aria-hidden className="absolute inset-x-[-30%] top-[38%] h-[30%] rotate-[-12deg] bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.06),transparent)] blur-md" />

      <span aria-hidden className="relative flex items-end gap-1.5">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={cn(
              "flex aspect-9/16 items-center justify-center rounded-lg border backdrop-blur-md transition-transform duration-300",
              i === 1 ? "w-14 border-white/55 bg-white/12 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.6)] group-hover:-translate-y-1" : "w-10 border-white/20 bg-white/[0.06]"
            )}
          >
            {i === 1 ? <Plus className="size-5 text-white" /> : <Shirt className="size-4 text-white/55" strokeWidth={1.5} />}
          </span>
        ))}
      </span>
      <span className="relative space-y-1.5">
        <span className="block text-sm font-semibold text-white">Your next reel</span>
        <span className="block text-[11px] text-white/85">Add 3–5 outfits. {brandName} opens and closes it.</span>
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

/**
 * Saves a file to the device. The video lives on the API's origin, where `<a download>` is ignored
 * (the browser just opens the video), so it is fetched and saved from a local blob; if that is
 * blocked, it opens in a new tab where it can be saved by hand.
 */
export async function downloadFile(url: string, name: string) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    const href = URL.createObjectURL(await res.blob());
    const a = Object.assign(document.createElement("a"), { href, download: name });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 4000);
  } catch {
    window.open(url, "_blank", "noopener");
  }
}

/** What can be done with a reel: Download first. While it renders, the button says how far along it is. */
export function ReelActions({ reel, onCopy, onShare, onNew }: { reel: BrandReel; onCopy: (url: string) => void; onShare: (r: BrandReel) => void; onNew: () => void }) {
  const [saving, setSaving] = useState(false);
  const file = `${reel.title.replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase() || "reel"}.mp4`;
  const working = reel.status === "RENDERING" || reel.status === "COMPOSING";
  const ready = reel.status === "READY" && Boolean(reel.videoUrl);
  const save = async () => {
    if (!reel.videoUrl) return;
    setSaving(true);
    await downloadFile(assetUrl(reel.videoUrl), file);
    setSaving(false);
  };
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-center gap-1.5">
      <StudioButton
        onClick={() => void save()}
        loading={saving || working}
        disabled={!ready}
        title={working ? "Ready to download when rendering finishes" : !ready ? (reel.status === "FAILED" ? "This reel didn't render" : "Sample reel: nothing to download") : `Save ${file}`}
        className="h-10 px-5 text-sm"
      >
        {!saving && !working && <Download className="size-4" aria-hidden />}
        {saving ? "Saving…" : working ? (reel.status === "COMPOSING" ? "Stitching…" : `Rendering ${reel.shotsReady}/${reel.shotsTotal}`) : "Download MP4"}
      </StudioButton>
      <StudioButton variant="secondary" disabled={!ready} onClick={() => reel.videoUrl && onCopy(reel.videoUrl)} className="h-10 px-4 text-xs">
        <Link2 className="size-3.5" aria-hidden /> Copy link
      </StudioButton>
      <StudioButton variant="secondary" disabled={!ready} onClick={() => onShare(reel)} className="h-10 px-4 text-xs">
        <Send className="size-3.5" aria-hidden /> Post to story
      </StudioButton>
      <StudioButton variant="secondary" onClick={onNew} className="h-10 px-4 text-xs">
        <Plus className="size-3.5" aria-hidden /> New reel
      </StudioButton>
    </div>
  );
}
