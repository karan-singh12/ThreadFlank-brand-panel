"use client";

import { useState } from "react";
import { Camera, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { brandApi } from "../api";

/**
 * The model and pose pickers: photographs, not drawings.
 *
 * Every preset the studio offers comes from the backend with the photo that represents it, rendered
 * once by `npm run studio:previews` and served from this panel's own `public/ai-studio/models/`
 * folder. A brand choosing a body should be looking at a body — a drawn mannequin tells you nothing
 * about what the shot will actually come back as.
 *
 * Preset photos are our own static files, so they load as plain `<img>` elements; `Photo` is for
 * user-generated imagery and rewrites its source to the API host, which these must not be.
 */

export const loadModelPresets = brandApi.modelPresets;
export const loadModelStatus = brandApi.modelStatus;
export const loadModelShots = brandApi.modelShots;

/**
 * A preset's photograph, or an empty studio frame when it has not been rendered yet. The frame is
 * deliberately an obvious blank rather than a stand-in drawing: a missing photo should read as
 * "no photo here", never as the model you are about to pay to shoot.
 */
export function PresetPhoto({ src, alt, className }: { src?: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  /**
   * Previews are rendered as WebP when the rendering script can encode them and as PNG when it
   * cannot, so a missing `.webp` is worth one try at `.png` before giving up on the photo.
   */
  const [fallback, setFallback] = useState(false);
  const url = src && fallback ? src.replace(/\.webp$/, ".png") : src;

  if (!url || failed) {
    return (
      <span className={cn("grid size-full place-items-center bg-[radial-gradient(ellipse_at_50%_25%,rgba(255,255,255,0.07),transparent_70%)]", className)}>
        <span className="flex flex-col items-center gap-1.5 px-2 text-center">
          <Camera className="size-5 text-white/25" strokeWidth={1.5} aria-hidden />
          <span className="text-[9px] leading-tight text-white/35">No photo yet</span>
        </span>
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => (fallback || !src?.endsWith(".webp") ? setFailed(true) : setFallback(true))}
      className={cn("size-full object-cover", className)}
    />
  );
}

/** One pickable preset: its photograph, its name, and a tick when it is the chosen one. */
export function PresetTile({
  previewUrl,
  label,
  sublabel,
  selected,
  onSelect,
  className,
}: {
  previewUrl?: string;
  label: string;
  sublabel?: string;
  selected: boolean;
  onSelect: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={label}
      onClick={onSelect}
      className={cn(
        "tile-frame group relative overflow-hidden rounded-2xl text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-bright",
        selected ? "ring-2 ring-accent-bright" : "ring-1 ring-white/10 hover:ring-white/25",
        className
      )}
    >
      <span className="tile-stage relative block aspect-[3/4] overflow-hidden bg-white/[0.03]">
        <PresetPhoto src={previewUrl} alt={label} />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/55 to-transparent" />
      </span>
      {selected && (
        <span aria-hidden className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full bg-white text-[#0b0b1e]">
          <Check className="size-3.5" strokeWidth={3} />
        </span>
      )}
      <span
        className={cn(
          "tile-label block px-2 py-1.5 transition-colors",
          selected ? "bg-accent/20 text-white" : "bg-white/[0.03] text-subtle group-hover:text-white"
        )}
      >
        <span className="block truncate text-[11px] font-medium">{label}</span>
        {sublabel && <span className="block truncate text-[9.5px] text-muted">{sublabel}</span>}
      </span>
    </button>
  );
}

/** A backdrop: its colour, its name, and a tick. No photo needed — the colour is the thing. */
export function BackdropTile({ swatch, label, selected, onSelect }: { swatch: string; label: string; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={label}
      title={label}
      onClick={onSelect}
      className={cn(
        "relative flex size-14 items-center justify-center rounded-xl transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-bright",
        selected ? "ring-2 ring-accent-bright ring-offset-2 ring-offset-[#0b0b1e]" : "ring-1 ring-white/15 hover:ring-white/35"
      )}
      style={{ background: swatch }}
    >
      {selected && (
        <span aria-hidden className="flex size-5 items-center justify-center rounded-full bg-white/90 text-[#0b0b1e]">
          <Check className="size-3.5" strokeWidth={3} />
        </span>
      )}
    </button>
  );
}
