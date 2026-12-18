"use client";

import { Check, ExternalLink, Pencil, Shirt, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Photo } from "@/components/ui/Photo";
import { useAuth } from "@/features/auth/AuthProvider";
import { cn, formatCompactNumber, formatRupee } from "@/lib/utils";
import { brandApi } from "../api";
import type { ProductItem } from "../types";
import { LOW_STOCK_AT } from "./constants";

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

/**
 * The photo check, as one badge. A piece that hasn't been checked yet shows nothing rather than a
 * guess; older data without a check result falls back to "has a photo".
 */
function photoBadge(product: ProductItem) {
  const cls = "bg-canvas/80 backdrop-blur-md";
  const status = product.photo?.status ?? (product.isDrapeReady ? "unchecked" : "missing");
  if (status === "good") return <Badge tone="success" className={cls}>Try-on ready</Badge>;
  if (status === "needs_work") return <Badge tone="warning" className={cls} title={product.photo?.issues[0]}>Fix photo</Badge>;
  if (status === "missing") return <Badge className={cls}>No photo</Badge>;
  return null;
}

/** One garment: photo first, then price, the buy-redirect and its numbers. */
export function ProductCard({
  product,
  selected,
  selecting = false,
  onToggleSelect,
  onEdit,
  onDelete,
}: {
  product: ProductItem;
  selected: boolean;
  /** Select mode: the checkbox shows on every card. Otherwise only on hover or keyboard focus. */
  selecting?: boolean;
  onToggleSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { token } = useAuth();
  const image = product.images?.[0];
  const host = hostOf(product.buyUrl);
  const out = product.stock <= 0;
  const low = !out && product.stock <= LOW_STOCK_AT;

  return (
    <article className="group flex flex-col">
      <div className={cn("relative aspect-[3/4] overflow-hidden photo-tile rounded-[18px] transition-[transform,box-shadow] duration-300 md:group-hover:-translate-y-1.5", selected && "ring-2 ring-accent-bright")}>
        {image ? (
          <Photo src={image} alt={product.title} className="object-top transition-transform duration-500 md:group-hover:scale-[1.04]" />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-muted">
            <Shirt className="size-8" strokeWidth={1.5} aria-label="No image" />
          </span>
        )}
        <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#010214]/80 via-transparent to-transparent" />
        {/* A 40px hit area around a 24px box. Off the photo until select mode or hover. */}
        <button
          type="button"
          role="checkbox"
          aria-checked={selected}
          aria-label={`Select ${product.title}`}
          onClick={onToggleSelect}
          className={cn(
            "group/check absolute left-1 top-1 z-10 flex size-10 items-center justify-center rounded-lg transition-opacity focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent-bright",
            selecting || selected ? "opacity-100" : "opacity-0 group-hover:opacity-100 [@media(hover:none)]:pointer-events-none [@media(hover:none)]:opacity-0"
          )}
        >
          <span className={cn("flex size-6 items-center justify-center rounded-md border backdrop-blur-md transition-colors", selected ? "border-transparent bg-accent text-snow" : "border-white/40 bg-canvas/70 text-transparent group-hover/check:border-white")}>
            <Check className="size-4" aria-hidden />
          </span>
        </button>
        <div className={cn("absolute right-2.5 top-2.5 flex flex-wrap gap-1.5", selecting || selected ? "left-11" : "left-2.5")}>
          {product.featured && <Badge tone="success" className="bg-canvas/80 backdrop-blur-md">★ Featured</Badge>}
          {product.status !== "PUBLISHED" && <Badge tone="warning" className="bg-canvas/80 backdrop-blur-md">Draft</Badge>}
          {photoBadge(product)}
          {(out || low) && (
            <Badge tone={out ? "warning" : "neutral"} className="bg-canvas/80 backdrop-blur-md">
              {out ? "Out of stock" : `${product.stock} left`}
            </Badge>
          )}
        </div>
        <p className="absolute inset-x-3 bottom-2.5 flex items-center justify-between text-[11px] tabular-nums text-snow">
          <span>{formatCompactNumber(product.drapesCount ?? 0)} try-ons</span>
          <span>{formatCompactNumber(product.clicksCount ?? 0)} buy clicks</span>
        </p>
      </div>

      <div className="px-1 pt-3">
        {/* Up to two lines, with the full name on hover, so long names aren't cut to "HRX by Hrithik Ro…". */}
        <h3 className="line-clamp-2 text-sm leading-snug text-white" title={product.title}>
          {product.title}
        </h3>
        <p className="mt-0.5 flex items-center justify-between text-xs">
          <span className="font-medium text-ink-soft">{product.price > 0 ? formatRupee(product.price) : "Price not set"}</span>
          <span className="truncate pl-2 text-muted" title={product.collection ? `${product.category} · ${product.collection}` : product.category}>{product.collection ?? product.category}</span>
        </p>

        <div className="mt-3 flex items-center gap-2">
          {host ? (
            <a
              href={product.buyUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                if (token) void brandApi.trackBuyClick(token, product.id).catch(() => undefined);
              }}
              title={`Opens ${product.buyUrl}`}
              className="glass-pill flex h-10 min-w-0 flex-1 items-center justify-between gap-2 rounded-full px-4 text-xs text-white/90 transition-[filter] hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-bright"
            >
              <span className="truncate">{host}</span>
              <ExternalLink className="size-3.5 shrink-0 text-accent-bright" aria-hidden />
            </a>
          ) : (
            <span className="flex h-10 flex-1 items-center rounded-full bg-gold/10 px-4 text-xs text-gold ring-1 ring-gold/25">No buy link set</span>
          )}
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Edit ${product.title}`}
            className="glass-pill flex size-10 shrink-0 items-center justify-center rounded-full text-subtle transition-[filter] hover:text-white hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-bright"
          >
            <Pencil className="size-3.5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete ${product.title}`}
            className="glass-pill flex size-10 shrink-0 items-center justify-center rounded-full text-subtle transition-[filter] hover:text-white hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-bright"
          >
            <Trash2 className="size-3.5" aria-hidden />
          </button>
        </div>
      </div>
    </article>
  );
}
