"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, LoaderCircle, Pencil, Shirt, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/ui/Controls";
import { Badge } from "@/components/ui/Badge";
import { Photo } from "@/components/ui/Photo";
import { useAuth } from "@/features/auth/AuthProvider";
import { cn, formatCompactNumber, formatRupee } from "@/lib/utils";
import { brandApi } from "../api";
import type { ProductItem } from "../types";
import { LOW_STOCK_AT } from "./constants";

// Pieces drawn on each side of the one in front
const REACH = 5;
const SWIPE_STEP = 60;
const TILT = 14;

// The front piece faces you; the rest hang angled behind it, closer together the further they are
function place(offset: number): React.CSSProperties {
  const far = Math.abs(offset);
  const side = Math.sign(offset);
  const x = far === 0 ? 0 : side * (0.82 + (far - 1) * 0.4);

  return {
    transform: `translateX(calc(-50% + var(--piece) * ${x})) translateZ(${far === 0 ? 90 : -70 * far}px) rotateY(${-side * 50}deg)`,
    zIndex: REACH + 1 - far,
    opacity: far > REACH - 1 ? 0 : 1,
    // Shaded rather than faded, so one piece never shows through another
    filter: `brightness(${1 - far * 0.13})`,
    pointerEvents: far > REACH - 1 ? "none" : "auto",
  };
}

// A wardrobe rail of the loaded garments that you browse one at a time
export function Showcase({
  items,
  total,
  hasMore,
  loadingMore,
  onLoadMore,
  onEdit,
  onDelete,
}: {
  items: ProductItem[];
  total: number;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  onEdit: (p: ProductItem) => void;
  onDelete: (p: ProductItem) => void;
}) {
  const { token } = useAuth();
  const [position, setPosition] = useState(0);
  const [photo, setPhoto] = useState({ id: "", at: 0 });
  const dragFrom = useRef<number | null>(null);
  const dragged = useRef(false);

  // Deleting or refreshing can leave the position past the end
  const index = Math.min(position, items.length - 1);
  const active = items[index];
  const shot = photo.id === active.id ? photo.at : 0;

  // The next page is asked for on a move near the end, so a failed one isn't retried in a loop
  const go = (to: number) => {
    const next = Math.max(0, Math.min(to, items.length - 1));
    setPosition(next);
    if (hasMore && !loadingMore && next >= items.length - REACH) onLoadMore();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const to = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: items.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    go(to);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    dragFrom.current = e.clientX;
    dragged.current = false;
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (dragFrom.current === null) return;
    const moved = e.clientX - dragFrom.current;
    if (Math.abs(moved) < SWIPE_STEP) return;
    dragFrom.current = e.clientX;
    dragged.current = true;
    go(index - Math.sign(moved));
  };

  const onPointerEnd = () => {
    dragFrom.current = null;
  };

  // Written straight to the element so following the mouse doesn't re-render the rail
  const tilt = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse") return;
    const box = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width - 0.5;
    const y = (e.clientY - box.top) / box.height - 0.5;
    e.currentTarget.style.setProperty("--turn-y", `${x * TILT}deg`);
    e.currentTarget.style.setProperty("--turn-x", `${-y * TILT}deg`);
  };

  const untilt = (e: React.PointerEvent<HTMLElement>) => {
    e.currentTarget.style.removeProperty("--turn-y");
    e.currentTarget.style.removeProperty("--turn-x");
  };

  const out = active.stock <= 0;
  const low = !out && active.stock <= LOW_STOCK_AT;

  return (
    <section aria-label="Showcase" aria-roledescription="carousel" className="space-y-4">
      <div
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onPointerLeave={onPointerEnd}
        className="relative h-[calc(var(--piece)*1.333+7.5rem)] touch-pan-y select-none overflow-hidden rounded-[24px] border border-white/10 bg-well [--piece:clamp(11rem,26vw,17rem)] [perspective:1400px] focus-visible:outline-2 focus-visible:outline-accent-bright"
      >
        {/* Wardrobe panelling and the light above the rail */}
        <span aria-hidden className="absolute inset-0 bg-[repeating-linear-gradient(90deg,transparent_0_11.9rem,var(--color-line)_11.9rem_12rem)] opacity-60" />
        <span aria-hidden className="dark-only absolute inset-x-1/4 top-0 h-40 bg-[radial-gradient(ellipse_at_top,var(--color-glass),transparent_70%)]" />
        <span aria-hidden className="absolute inset-x-4 top-7 h-1.5 rounded-full bg-gradient-to-b from-white/45 to-white/10" />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-14 border-t border-white/10 bg-gradient-to-b from-white/[0.05] to-transparent" />

        <div className="pointer-events-none absolute inset-0 [transform-style:preserve-3d]">
          {items.map((p, i) => {
            const offset = i - index;
            if (Math.abs(offset) > REACH) return null;
            const front = offset === 0;
            const src = p.images?.[front ? shot : 0];

            return (
              <div
                key={p.id}
                style={place(offset)}
                className="absolute left-1/2 top-7 w-(--piece) origin-top transition-[transform,opacity,filter] duration-500 ease-out motion-reduce:transition-none"
              >
                <Hanger />
                <button
                  type="button"
                  tabIndex={front ? 0 : -1}
                  aria-label={front ? p.title : `Show ${p.title}`}
                  aria-current={front || undefined}
                  onClick={() => {
                    if (!dragged.current) go(i);
                  }}
                  onPointerMove={front ? tilt : undefined}
                  onPointerLeave={front ? untilt : undefined}
                  style={front ? { transform: "rotateX(var(--turn-x, 0deg)) rotateY(var(--turn-y, 0deg))" } : undefined}
                  className={cn(
                    "photo-tile relative block aspect-[3/4] w-full overflow-hidden rounded-[18px] border border-white/10 shadow-(--shadow-pop) transition-transform duration-200 ease-out motion-reduce:!transform-none",
                    !front && "cursor-pointer"
                  )}
                >
                  {src ? (
                    <Photo key={src} src={src} alt="" className="pointer-events-none object-top" />
                  ) : (
                    <span className="absolute inset-0 flex items-center justify-center bg-surface text-muted">
                      <Shirt className="size-10" strokeWidth={1.5} aria-hidden />
                    </span>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        <Arrow side="left" disabled={index === 0} onClick={() => go(index - 1)} />
        <Arrow side="right" disabled={index === items.length - 1 && !hasMore} onClick={() => go(index + 1)} />

        <p className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-2 text-xs tabular-nums text-muted" aria-live="polite">
          {index + 1} of {total.toLocaleString("en-IN")}
          {loadingMore && <LoaderCircle className="size-3.5 animate-spin" aria-label="Loading more" />}
        </p>
      </div>

      <div className="flex flex-col gap-4 rounded-[24px] border border-white/10 bg-well p-4 sm:p-5 lg:flex-row lg:items-center">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg text-white">{active.title}</h3>
            {active.status !== "PUBLISHED" && <Badge tone="warning">Draft</Badge>}
            {(out || low) && <Badge tone={out ? "warning" : "neutral"}>{out ? "Out of stock" : `${active.stock} left`}</Badge>}
          </div>
          <p className="mt-1 text-sm text-muted">
            <span className="font-medium text-ink-soft">{active.price > 0 ? formatRupee(active.price) : "Price not set"}</span>
            {" · "}
            {active.category}
            {active.collection ? ` · ${active.collection}` : ""}
          </p>
          <p className="mt-1 text-xs tabular-nums text-muted">
            {formatCompactNumber(active.drapesCount ?? 0)} try-ons · {formatCompactNumber(active.clicksCount ?? 0)} buy clicks
          </p>
        </div>

        {active.images.length > 1 && (
          <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Photos of this garment">
            {active.images.map((src, i) => (
              <button
                key={src}
                type="button"
                aria-label={`Photo ${i + 1}`}
                aria-pressed={i === shot}
                onClick={() => setPhoto({ id: active.id, at: i })}
                className={cn("photo-tile relative h-16 w-12 shrink-0 overflow-hidden rounded-lg", i === shot ? "ring-2 ring-accent-bright" : "opacity-60 hover:opacity-100")}
              >
                <Photo src={src} alt="" className="object-top" />
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {active.buyUrl && (
            <a
              href={active.buyUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                if (token) void brandApi.trackBuyClick(token, active.id).catch(() => undefined);
              }}
              className="glass-pill flex h-10 items-center gap-2 rounded-full px-4 text-sm text-white/90 transition-[filter] hover:brightness-125 focus-visible:outline-2 focus-visible:outline-accent-bright"
            >
              Buy page <ExternalLink className="size-3.5 text-accent-bright" aria-hidden />
            </a>
          )}
          <ActionButton variant="ghost" className="h-10 px-4" onClick={() => onEdit(active)}>
            <Pencil className="size-4" aria-hidden /> Edit
          </ActionButton>
          <ActionButton variant="danger" className="h-10 px-4" onClick={() => onDelete(active)}>
            <Trash2 className="size-4" aria-hidden /> Delete
          </ActionButton>
        </div>
      </div>
    </section>
  );
}

function Hanger() {
  return (
    <svg viewBox="0 0 120 34" aria-hidden className="mx-auto -mb-1 block h-9 w-3/5 text-subtle" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M60 14V9c0-2 5-2 5-6a5 5 0 0 0-10 0" />
      <path d="M60 14 8 31M60 14l52 17" />
    </svg>
  );
}

function Arrow({ side, disabled, onClick }: { side: "left" | "right"; disabled: boolean; onClick: () => void }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;

  return (
    <button
      type="button"
      onClick={onClick}
      // A drag starting here would swallow the click
      onPointerDown={(e) => e.stopPropagation()}
      disabled={disabled}
      aria-label={side === "left" ? "Previous garment" : "Next garment"}
      className={cn(
        "absolute top-1/2 z-20 flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/12 bg-canvas/80 text-white backdrop-blur-md transition-opacity disabled:opacity-0",
        side === "left" ? "left-3" : "right-3"
      )}
    >
      <Icon className="size-5" aria-hidden />
    </button>
  );
}
