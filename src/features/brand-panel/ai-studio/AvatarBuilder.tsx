"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/lib/utils";
import type { AvatarInput, AvatarOptions, ModelPreset } from "../types";
import { Chip, Hint, StudioButton, StudioInput } from "./studio-ui";

/** The server's lists, for when it is too old to send its own. Kept in step with avatars.ts. */
export const AVATAR_FALLBACK: AvatarOptions = {
  genders: [
    { id: "woman", label: "Woman" },
    { id: "man", label: "Man" },
  ],
  skinTones: [
    { id: "fair", label: "Fair", swatch: "#f1d3bd" },
    { id: "light", label: "Light", swatch: "#e2b897" },
    { id: "wheatish", label: "Wheatish", swatch: "#c99a72" },
    { id: "medium", label: "Medium", swatch: "#a8774f" },
    { id: "dusky", label: "Dusky", swatch: "#835636" },
    { id: "deep", label: "Deep", swatch: "#5a3a24" },
  ],
  ages: [
    { id: "18-24", label: "18–24" },
    { id: "25-34", label: "25–34" },
    { id: "35-44", label: "35–44" },
    { id: "45+", label: "45+" },
  ],
  hair: [
    { id: "long-straight", label: "Long, straight", genders: ["woman"] },
    { id: "long-wavy", label: "Long, wavy", genders: ["woman"] },
    { id: "bun", label: "Bun", genders: ["woman"] },
    { id: "bob", label: "Bob", genders: ["woman"] },
    { id: "curly", label: "Curly", genders: ["woman", "man"] },
    { id: "short-crop", label: "Short crop", genders: ["man"] },
    { id: "textured", label: "Textured", genders: ["man"] },
    { id: "long-tied", label: "Long, tied", genders: ["man"] },
  ],
  max: 12,
};

export const BODY_FALLBACK: Pick<ModelPreset, "id" | "label" | "blurb">[] = [
  { id: "slim", label: "Slim", blurb: "Lean, straight frame" },
  { id: "regular", label: "Regular", blurb: "The everyday fit" },
  { id: "curve", label: "Curve", blurb: "Fuller hips and bust" },
  { id: "tall", label: "Tall", blurb: "Long line, 180cm" },
  { id: "petite", label: "Petite", blurb: "Under 160cm" },
  { id: "broad", label: "Broad", blurb: "Wide shoulders" },
];


/** A flat tint of the model's skin tone, used wherever a portrait isn't rendered yet. */
export const skinTint = (swatch: string) => `color-mix(in srgb, ${swatch} 38%, #111936)`;

/**
 * Builds one of the brand's own models from fixed choices. Saving is free; the portrait (the
 * reference every later shoot is matched to) can be rendered now or later.
 */
export function AvatarBuilder({
  open,
  onClose,
  options,
  bodies,
  cost,
  canRender,
  saving,
  error,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  options: AvatarOptions;
  bodies: Pick<ModelPreset, "id" | "label" | "blurb">[];
  cost: number;
  canRender: boolean;
  saving: boolean;
  error: string;
  onSave: (input: AvatarInput) => void;
}) {
  const [name, setName] = useState("");
  const [gender, setGender] = useState(options.genders[0]?.id ?? "woman");
  const [bodyId, setBodyId] = useState(bodies[1]?.id ?? bodies[0]?.id ?? "regular");
  const [skinTone, setSkinTone] = useState(options.skinTones[2]?.id ?? options.skinTones[0]?.id ?? "");
  const [ageRange, setAgeRange] = useState(options.ages[1]?.id ?? options.ages[0]?.id ?? "");
  const [hair, setHair] = useState("");
  const [notes, setNotes] = useState("");
  const [render, setRender] = useState(canRender);

  const hairFor = options.hair.filter((h) => h.genders.includes(gender));
  const hairId = hairFor.some((h) => h.id === hair) ? hair : (hairFor[0]?.id ?? "");
  const skin = options.skinTones.find((s) => s.id === skinTone);
  const swatch = skin?.swatch ?? "#a8774f";
  const body = bodies.find((b) => b.id === bodyId);
  const age = options.ages.find((a) => a.id === ageRange);
  const valid = name.trim().length > 0 && hairId && skinTone && ageRange && bodyId;

  return (
    <Modal open={open} onClose={onClose} title="New model" className="desk border-edge sm:max-w-4xl">
      <div className="grid gap-6 md:grid-cols-[240px_minmax(0,1fr)]">
        {/* Who you're making, as you make them */}
        <div className="space-y-3 md:sticky md:top-0">
          <div className="overflow-hidden rounded-xl border border-edge bg-field">
            <div className="relative aspect-4/5" style={{ background: skinTint(swatch) }}>
              <svg viewBox="0 0 100 140" className="absolute inset-x-0 bottom-0 mx-auto h-[86%]" aria-hidden>
                <circle cx="50" cy="26" r="15" fill={swatch} />
                <path
                  d={
                    bodyId === "curve" || bodyId === "broad"
                      ? "M18 140 C18 92 26 62 50 58 C74 62 82 92 82 140 Z"
                      : bodyId === "slim" || bodyId === "petite"
                        ? "M30 140 C30 96 36 64 50 60 C64 64 70 96 70 140 Z"
                        : "M24 140 C24 94 31 63 50 59 C69 63 76 94 76 140 Z"
                  }
                  fill={swatch}
                />
              </svg>
            </div>
            <div className="px-3 py-2.5">
              <p className="truncate text-sm font-semibold text-fg">{name.trim() || "Your model"}</p>
              <p className="truncate text-[11px] text-fg-3">{[options.genders.find((g) => g.id === gender)?.label, body?.label, age?.label].filter(Boolean).join(" · ")}</p>
            </div>
          </div>
          <Hint>Used on every shoot, so each outfit is seen on the same person.</Hint>
        </div>

        <div className="space-y-5">
          <StudioInput autoFocus label="Name" value={name} onChange={setName} max={40} placeholder="e.g. Aanya" />

          <Group label="Gender">
            {options.genders.map((g) => (
              <Chip key={g.id} role="radio" aria-checked={gender === g.id} on={gender === g.id} onClick={() => setGender(g.id)}>
                {g.label}
              </Chip>
            ))}
          </Group>

          <div className="space-y-2">
            <p className="text-xs font-medium text-fg-2">Body</p>
            <div role="radiogroup" aria-label="Body" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {bodies.map((b) => {
                const on = bodyId === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setBodyId(b.id)}
                    className={cn("rounded-xl border bg-field px-3 py-2.5 text-left transition-colors", on ? "border-white ring-1 ring-white" : "border-edge hover:border-fg-3")}
                  >
                    <span className={cn("block text-sm font-medium", on ? "text-fg" : "text-fg")}>{b.label}</span>
                    <span className="block truncate text-[11px] text-fg-3">{b.blurb}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <Group label="Skin tone">
            {options.skinTones.map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={skinTone === s.id}
                aria-label={s.label}
                title={s.label}
                onClick={() => setSkinTone(s.id)}
                className={cn("flex size-10 items-center justify-center rounded-full transition-all", skinTone === s.id ? "ring-2 ring-white ring-offset-2 ring-offset-panel" : "ring-1 ring-edge hover:ring-fg-3")}
                style={{ background: s.swatch }}
              >
                {skinTone === s.id && <Check className="size-4 text-fg" strokeWidth={3} aria-hidden />}
              </button>
            ))}
          </Group>

          <Group label="Age">
            {options.ages.map((a) => (
              <Chip key={a.id} role="radio" aria-checked={ageRange === a.id} on={ageRange === a.id} onClick={() => setAgeRange(a.id)}>
                {a.label}
              </Chip>
            ))}
          </Group>

          <Group label="Hair">
            {hairFor.map((h) => (
              <Chip key={h.id} role="radio" aria-checked={hairId === h.id} on={hairId === h.id} onClick={() => setHair(h.id)}>
                {h.label}
              </Chip>
            ))}
          </Group>

          <StudioInput label="Details (optional)" value={notes} onChange={setNotes} max={160} placeholder="e.g. Sharp jawline, a small nose pin" />

          {error && <Hint tone="error">{error}</Hint>}

          <div className="flex flex-col gap-3 border-t border-edge pt-4 sm:flex-row sm:items-center sm:justify-between">
            <span className={cn("flex items-center gap-2.5 text-sm", canRender ? "text-fg" : "text-fg-3")}>
              <input id="render-portrait" type="checkbox" checked={render && canRender} disabled={!canRender} onChange={(e) => setRender(e.target.checked)} className="size-4 accent-white" />
              <label htmlFor="render-portrait"><span className={canRender ? "text-fg" : "text-fg-3"}>{canRender ? `Render portrait now · ${cost} credits` : "Portraits are offline. Save now, render later."}</span></label>
            </span>
            <StudioButton
              loading={saving}
              disabled={!valid}
              onClick={() => onSave({ name: name.trim(), gender, bodyId, skinTone, ageRange, hair: hairId, notes: notes.trim() || undefined, renderPortrait: render && canRender })}
            >
              Save model
            </StudioButton>
          </div>
        </div>
      </div>
    </Modal>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-fg-2">{label}</p>
      <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
        {children}
      </div>
    </div>
  );
}
