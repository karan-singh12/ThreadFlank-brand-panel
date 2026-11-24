"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SectionType, StoreSection, StoreVideo } from "../types";
import { cellClass } from "../catalog/styles";
import { MAX_SECTIONS, SECTION_INFO, moveItem, newSection, sectionProblem } from "./sections";

type Choices = { collections: readonly string[]; occasions: readonly string[]; categories: readonly string[]; videos: StoreVideo[] };

const LIMITS = [4, 8, 12, 16, 24];

/** The store's sections, in order. Drag a row, or use the arrows (keyboard and touch friendly). */
export function SectionList({ sections, onChange, choices }: { sections: StoreSection[]; onChange: (s: StoreSection[]) => void; choices: Choices }) {
  const [dragging, setDragging] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const set = (i: number, patch: Partial<StoreSection>) => onChange(sections.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  const add = (type: SectionType) => {
    onChange([...sections, newSection(type, { collection: choices.collections[0], occasion: choices.occasions[0], category: choices.categories[0] })]);
    setAdding(false);
  };

  return (
    <div className="space-y-2">
      <ol className="space-y-2">
        {sections.map((s, i) => {
          const info = SECTION_INFO[s.type];
          const problem = sectionProblem(s, i + 1);
          return (
            <li
              key={s.id}
              draggable
              onDragStart={(e) => {
                setDragging(i);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(i);
              }}
              onDragLeave={() => setOver((o) => (o === i ? null : o))}
              onDrop={(e) => {
                e.preventDefault();
                if (dragging !== null) onChange(moveItem(sections, dragging, i));
                setDragging(null);
                setOver(null);
              }}
              onDragEnd={() => {
                setDragging(null);
                setOver(null);
              }}
              className={cn(
                "rounded-2xl border bg-white/[0.03] p-3 transition-colors",
                over === i && dragging !== i ? "border-accent-bright/60" : "border-white/10",
                dragging === i && "opacity-50",
                s.hidden && "opacity-60",
              )}
            >
              <div className="flex items-start gap-2">
                <span className="mt-2 cursor-grab text-muted active:cursor-grabbing" aria-hidden>
                  <GripVertical className="size-4" />
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] uppercase tracking-[0.08em] text-accent-bright">{info.label}</span>
                    {s.hidden && <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-muted">Hidden</span>}
                  </div>
                  <input aria-label={`Title of section ${i + 1}`} value={s.title ?? ""} maxLength={60} placeholder={info.label} onChange={(e) => set(i, { title: e.target.value })} className={cellClass} />
                  <div className="flex flex-wrap gap-2">
                    {s.type === "collection" && (
                      <Select label={`Collection for section ${i + 1}`} value={s.collection ?? ""} options={choices.collections} empty="No collections yet" onChange={(v) => set(i, { collection: v })} />
                    )}
                    {s.type === "occasion" && <Select label={`Occasion for section ${i + 1}`} value={s.occasion ?? ""} options={choices.occasions} empty="No occasions" onChange={(v) => set(i, { occasion: v })} />}
                    {s.type === "category" && <Select label={`Category for section ${i + 1}`} value={s.category ?? ""} options={choices.categories} empty="No categories" onChange={(v) => set(i, { category: v })} />}
                    {s.type === "videos" && <VideoPicker videos={choices.videos} value={s.videoIds ?? []} onChange={(videoIds) => set(i, { videoIds })} />}
                    {s.type !== "launches" && s.type !== "videos" && s.type !== "pinned" && (
                      <label className="inline-flex items-center gap-2 text-xs text-muted">
                        Show
                        <select aria-label={`How many pieces in section ${i + 1}`} value={s.limit ?? 8} onChange={(e) => set(i, { limit: Number(e.target.value) })} className={cn(cellClass, "w-auto appearance-none pr-6 [&>option]:bg-[#0b0b1e]")}>
                          {LIMITS.map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                  {problem && <p className="text-xs text-[#f6c453]">{problem}</p>}
                </div>
                <div className="flex shrink-0 flex-col gap-1 sm:flex-row">
                  <IconButton label={`Move section ${i + 1} up`} disabled={i === 0} onClick={() => onChange(moveItem(sections, i, i - 1))}>
                    <ArrowUp className="size-4" />
                  </IconButton>
                  <IconButton label={`Move section ${i + 1} down`} disabled={i === sections.length - 1} onClick={() => onChange(moveItem(sections, i, i + 1))}>
                    <ArrowDown className="size-4" />
                  </IconButton>
                  <IconButton label={s.hidden ? `Show section ${i + 1}` : `Hide section ${i + 1}`} onClick={() => set(i, { hidden: !s.hidden })}>
                    {s.hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </IconButton>
                  <IconButton label={`Remove section ${i + 1}`} danger onClick={() => onChange(sections.filter((_, j) => j !== i))}>
                    <Trash2 className="size-4" />
                  </IconButton>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      {sections.length < MAX_SECTIONS &&
        (adding ? (
          <div className="grid gap-2 rounded-2xl border border-dashed border-white/15 p-3 sm:grid-cols-2">
            {(Object.keys(SECTION_INFO) as SectionType[])
              .filter((t) => SECTION_INFO[t].addable)
              .map((t) => (
                <button key={t} type="button" onClick={() => add(t)} className="rounded-xl border border-white/10 px-3 py-2.5 text-left transition-colors hover:border-accent-bright/50 hover:bg-white/[0.03]">
                  <span className="block text-sm text-white">{SECTION_INFO[t].label}</span>
                  <span className="block text-xs text-muted">{SECTION_INFO[t].blurb}</span>
                </button>
              ))}
            <button type="button" onClick={() => setAdding(false)} className="text-xs text-muted hover:text-white sm:col-span-2">
              Cancel
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setAdding(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 py-3 text-sm text-accent-bright transition-colors hover:border-accent-bright/50">
            <Plus className="size-4" aria-hidden /> Add a section
          </button>
        ))}
    </div>
  );
}

function IconButton({ label, onClick, disabled, danger, children }: { label: string; onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} disabled={disabled} onClick={onClick} className={cn("flex size-8 items-center justify-center rounded-lg text-muted transition-colors disabled:opacity-30", danger ? "hover:bg-red-500/10 hover:text-red-300" : "hover:bg-white/5 hover:text-white")}>
      {children}
    </button>
  );
}

function Select({ label, value, options, empty, onChange }: { label: string; value: string; options: readonly string[]; empty: string; onChange: (v: string) => void }) {
  // A value saved earlier that's no longer in the list stays selectable, so it isn't silently changed.
  const list = value && !options.includes(value) ? [value, ...options] : options;
  if (list.length === 0) return <p className="text-xs text-muted">{empty}</p>;
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className={cn(cellClass, "w-auto min-w-40 appearance-none [&>option]:bg-[#0b0b1e]")}>
      {!value && <option value="">Choose…</option>}
      {list.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

function VideoPicker({ videos, value, onChange }: { videos: StoreVideo[]; value: string[]; onChange: (ids: string[]) => void }) {
  if (videos.length === 0) return <p className="text-xs text-muted">No finished videos yet. Make a reel in AI Studio and it can show here.</p>;
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id].slice(0, 6));
  return (
    <div className="w-full space-y-1.5">
      <p className="text-xs text-muted">{value.length ? `${value.length} picked, shown in this order` : "None picked: your newest four show"}</p>
      <ul className="flex flex-wrap gap-2">
        {videos.map((v) => {
          const on = value.includes(v.id);
          return (
            <li key={v.id}>
              <button type="button" aria-pressed={on} onClick={() => toggle(v.id)} className={cn("relative block h-20 w-14 overflow-hidden rounded-lg ring-1", on ? "ring-2 ring-accent-bright" : "ring-white/15 opacity-70 hover:opacity-100")} title={v.title}>
                <video src={v.url} poster={v.poster} muted playsInline preload="metadata" className="size-full object-cover" />
                {on && <span className="absolute right-1 top-1 flex size-4 items-center justify-center rounded-full bg-accent text-[10px] text-white">{value.indexOf(v.id) + 1}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
