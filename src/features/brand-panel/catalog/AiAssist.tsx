"use client";

import { useState } from "react";
import { Check, LoaderCircle, PenLine, Sparkles, X } from "lucide-react";
import { ActionButton, Notice, Segmented } from "@/components/ui/Controls";
import { useAuth } from "@/features/auth/AuthProvider";
import { cn } from "@/lib/utils";
import { brandApi } from "../api";
import { useBrandPanel } from "../BrandPanelProvider";
import { errorMessage } from "../useResource";
import type { DescribeLanguage, DescribeTone, ListingDraft, TagSuggestion } from "../types";
import { fieldClass } from "./styles";

/** What the form hands over so suggestions can be applied field by field. */
export type TagTarget = {
  category: (v: string) => void;
  occasions: (v: string[]) => void;
  colors: (v: string[]) => void;
  fabric: (v: string) => void;
  pattern: (v: string) => void;
  tags: (v: string[]) => void;
  title: (v: string) => void;
};

const credits = (n: number, left: number) => `Used ${n} credit${n === 1 ? "" : "s"} · ${left.toLocaleString("en-IN")} left`;

/**
 * Reads the main photo and suggests category, occasions, colours, fabric, pattern and tags. Nothing
 * is changed until the brand chooses: each line has its own Use button, and Use all applies them.
 */
export function AutoFill({ image, title, categories, apply }: { image?: string; title: string; categories: readonly string[]; apply: TagTarget }) {
  const { token } = useAuth();
  const { setCredits } = useBrandPanel();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<TagSuggestion | null>(null);
  const [used, setUsed] = useState<Set<string>>(new Set());

  const run = async () => {
    if (!token || !image) return;
    setBusy(true);
    setError("");
    try {
      const r = await brandApi.autoTag(token, image, title);
      setResult(r);
      setUsed(new Set());
      setCredits(r.remainingCredits);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const lines: { id: string; label: string; value: string; use: () => void }[] = [];
  if (result) {
    if (result.category && categories.includes(result.category)) lines.push({ id: "category", label: "Category", value: result.category, use: () => apply.category(result.category!) });
    if (result.occasions.length) lines.push({ id: "occasions", label: "Occasions", value: result.occasions.join(", "), use: () => apply.occasions(result.occasions) });
    if (result.colors.length) lines.push({ id: "colors", label: "Colours", value: result.colors.join(", "), use: () => apply.colors(result.colors) });
    if (result.fabric) lines.push({ id: "fabric", label: "Fabric", value: result.fabric, use: () => apply.fabric(result.fabric!) });
    if (result.pattern) lines.push({ id: "pattern", label: "Pattern", value: result.pattern, use: () => apply.pattern(result.pattern!) });
    if (result.tags.length) lines.push({ id: "tags", label: "Style tags", value: result.tags.join(", "), use: () => apply.tags(result.tags) });
    if (result.title && !title.trim()) lines.push({ id: "title", label: "Name", value: result.title, use: () => apply.title(result.title!) });
  }
  const use = (line: (typeof lines)[number]) => {
    line.use();
    setUsed((s) => new Set(s).add(line.id));
  };

  return (
    <div className="rounded-2xl border border-accent-bright/25 bg-accent/[0.06] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-medium text-white">
            <Sparkles className="size-4 text-accent-bright" aria-hidden /> Fill in from the photo
          </p>
          <p className="mt-0.5 text-xs text-muted">{image ? "Reads your main photo and suggests the details below. 1 credit, only charged if it works." : "Add a photo first."}</p>
        </div>
        <ActionButton variant="light" disabled={!image || busy} loading={busy} onClick={() => void run()}>
          {result ? "Read again" : "Suggest details"}
        </ActionButton>
      </div>

      {error && (
        <div className="mt-3">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      {result && (
        <div className="mt-3 space-y-2">
          {lines.length === 0 ? (
            <p className="text-xs text-muted">Nothing new to suggest for this piece.</p>
          ) : (
            <>
              <ul className="divide-y divide-white/5 rounded-xl bg-canvas/40">
                {lines.map((l) => {
                  const done = used.has(l.id);
                  return (
                    <li key={l.id} className="flex items-center gap-3 px-3 py-2">
                      <span className="w-24 shrink-0 text-[11px] uppercase tracking-[0.08em] text-muted">{l.label}</span>
                      <span className="min-w-0 flex-1 truncate text-sm text-white" title={l.value}>
                        {l.value}
                      </span>
                      <button
                        type="button"
                        disabled={done}
                        onClick={() => use(l)}
                        className={cn("inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-3 text-xs transition-colors", done ? "text-green" : "border border-white/12 text-subtle hover:border-white/25 hover:text-white")}
                      >
                        {done ? (
                          <>
                            <Check className="size-3.5" aria-hidden /> Used
                          </>
                        ) : (
                          "Use"
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-muted">{credits(result.creditsDeducted, result.remainingCredits)}</p>
                <ActionButton variant="ghost" disabled={lines.every((l) => used.has(l.id))} onClick={() => lines.filter((l) => !used.has(l.id)).forEach(use)}>
                  Use all
                </ActionButton>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

const TONES: { id: DescribeTone; label: string }[] = [
  { id: "elegant", label: "Elegant" },
  { id: "festive", label: "Festive" },
  { id: "playful", label: "Playful" },
  { id: "minimal", label: "Minimal" },
];

/** Writes the title, description and SEO keywords in English or Hinglish. The brand picks Use, or tries again. */
export function WriteListing({
  context,
  onUse,
  onClose,
}: {
  context: { imageUrl?: string; title: string; category: string; fabric: string; pattern: string; colors: string[]; occasions: string[] };
  onUse: (d: ListingDraft) => void;
  onClose: () => void;
}) {
  const { token } = useAuth();
  const { setCredits } = useBrandPanel();
  const [tone, setTone] = useState<DescribeTone>("elegant");
  const [language, setLanguage] = useState<DescribeLanguage>("english");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<ListingDraft | null>(null);

  const write = async () => {
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      const d = await brandApi.describe(token, {
        ...(context.imageUrl ? { imageUrl: context.imageUrl } : {}),
        ...(context.title.trim() ? { title: context.title.trim() } : {}),
        ...(context.category ? { category: context.category } : {}),
        ...(context.fabric.trim() ? { fabric: context.fabric.trim() } : {}),
        ...(context.pattern.trim() ? { pattern: context.pattern.trim() } : {}),
        ...(context.colors.length ? { colors: context.colors.slice(0, 6) } : {}),
        ...(context.occasions.length ? { occasions: context.occasions.slice(0, 6) } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        tone,
        language,
      });
      setDraft(d);
      setCredits(d.remainingCredits);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-accent-bright/25 bg-accent/[0.06] p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-medium text-white">
          <PenLine className="size-4 text-accent-bright" aria-hidden /> Write the listing
        </p>
        <button type="button" aria-label="Close the writer" onClick={onClose} className="flex size-8 items-center justify-center rounded-full text-muted hover:text-white">
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <div className="flex flex-wrap gap-3">
        <Segmented label="Tone" value={tone} onChange={setTone} options={TONES} />
        <Segmented
          label="Language"
          value={language}
          onChange={setLanguage}
          options={[
            { id: "english", label: "English" },
            { id: "hinglish", label: "Hinglish" },
          ]}
        />
      </div>
      <input value={notes} maxLength={400} onChange={(e) => setNotes(e.target.value)} placeholder="Anything to mention? e.g. hand-block printed in Jaipur (optional)" aria-label="Notes for the writer" className={fieldClass} />
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] text-muted">2 credits, only charged if it works.</p>
        <ActionButton variant="light" loading={busy} onClick={() => void write()}>
          {draft ? "Try again" : "Write it"}
        </ActionButton>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      {busy && !draft && (
        <p className="flex items-center gap-2 text-xs text-muted">
          <LoaderCircle className="size-3.5 animate-spin" aria-hidden /> Writing…
        </p>
      )}
      {draft && (
        <div className="space-y-2 rounded-xl bg-canvas/40 p-3">
          <p className="text-sm font-medium text-white">{draft.title}</p>
          <p className="whitespace-pre-line text-sm text-subtle">{draft.description}</p>
          {draft.seoKeywords.length > 0 && (
            <p className="flex flex-wrap gap-1.5 pt-1">
              {draft.seoKeywords.map((k) => (
                <span key={k} className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] text-muted">
                  {k}
                </span>
              ))}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-[11px] text-muted">{credits(draft.creditsDeducted, draft.remainingCredits)}</p>
            <ActionButton onClick={() => onUse(draft)}>Use this</ActionButton>
          </div>
        </div>
      )}
    </div>
  );
}
