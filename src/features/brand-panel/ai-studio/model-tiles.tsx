"use client";

import { useState } from "react";
import { Camera, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { brandApi } from "../api";

// Preset photos rendered by `npm run studio:previews` into public/ai-studio/models
// Plain <img> since they're our static files; Photo would rewrite them to the API host

export const loadModelPresets = brandApi.modelPresets;
export const loadModelStatus = brandApi.modelStatus;
export const loadModelShots = brandApi.modelShots;

// A plain empty frame when no photo exists yet, so it never passes for the model you're paying for
export function PresetPhoto({ src, alt, className }: { src?: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  // Previews are WebP when the script can encode it, else PNG, so try .png once before giving up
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

// One pickable preset: its photograph, its name, and a tick when it is the chosen one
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
        "tile-frame group relative overflow-hidden rounded-2xl text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
        selected ? "ring-2 ring-white" : "ring-1 ring-white/10 hover:ring-white/25",
        className
      )}
    >
      <span className="tile-stage relative block aspect-[3/4] overflow-hidden bg-white/[0.03]">
        <PresetPhoto src={previewUrl} alt={label} />
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/55 to-transparent" />
      </span>
      {selected && (
        <span aria-hidden className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full bg-white text-ink-strong">
          <Check className="size-3.5" strokeWidth={3} />
        </span>
      )}
      <span
        className={cn(
          "tile-label block px-2 py-1.5 transition-colors",
          selected ? "bg-white/90 text-fg" : "bg-white/[0.03] text-subtle group-hover:text-white"
        )}
      >
        <span className="block truncate text-[11px] font-medium">{label}</span>
        {sublabel && <span className="block truncate text-[9.5px] text-muted">{sublabel}</span>}
      </span>
    </button>
  );
}

// A backdrop: its colour, its name, and a tick. No photo needed — the colour is the thing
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
        "relative flex size-14 items-center justify-center rounded-xl transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
        selected ? "ring-2 ring-white ring-offset-2 ring-offset-panel" : "ring-1 ring-edge hover:ring-fg-3"
      )}
      style={{ background: swatch }}
    >
      {selected && (
        <span aria-hidden className="flex size-5 items-center justify-center rounded-full bg-white text-ink-strong shadow-sm">
          <Check className="size-3.5" strokeWidth={3} />
        </span>
      )}
    </button>
  );
}
