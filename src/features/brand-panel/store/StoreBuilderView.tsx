"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, ExternalLink, Link2, LoaderCircle, Monitor, Palette, Smartphone } from "lucide-react";
import { ActionButton, Notice, Segmented } from "@/components/ui/Controls";
import { Modal } from "@/components/ui/Modal";
import { useAuth } from "@/features/auth/AuthProvider";
import { cn, formatRelative } from "@/lib/utils";
import { brandApi } from "../api";
import { BrandPageHeader } from "../BrandPageHeader";
import { BrandPage } from "../BrandPage";
import { BrandSettings } from "../BrandSettings";
import { useBrandPanel } from "../BrandPanelProvider";
import { errorMessage, useResource } from "../useResource";
import type { StoreBuilderState, StoreLayout, StorePreviewData, StoreVideo, Taxonomy } from "../types";
import { fieldClass } from "../catalog/styles";
import { SectionList } from "./SectionList";
import { PinnedPicker } from "./PinnedPicker";
import { StorePreview } from "./StorePreview";
import { sectionProblem } from "./sections";

const SAVE_AFTER_MS = 800;

const loadState = brandApi.store;
const loadTaxonomy = brandApi.taxonomy;
/** Finished reels and clips, for the cover video and the videos section. */
const loadVideos = async (token: string, signal: AbortSignal): Promise<StoreVideo[]> => {
  const [reels, clips] = await Promise.all([brandApi.reels(token, signal).catch(() => []), brandApi.videos(token, signal).catch(() => [])]);
  return [
    ...reels.filter((r) => r.status === "READY" && r.videoUrl).map((r) => ({ id: r.id, kind: "reel" as const, url: r.videoUrl!, title: r.title, aspectRatio: r.aspectRatio })),
    ...clips.filter((c) => c.status === "READY" && c.videoUrl).map((c) => ({ id: c.id, kind: "clip" as const, url: c.videoUrl!, title: "Motion clip", aspectRatio: c.aspectRatio, poster: c.sourceImageUrl })),
  ];
};

export function StoreBuilderView() {
  const { token } = useAuth();
  const { brand, facets } = useBrandPanel();
  const state = useResource(loadState);
  const taxonomy = useResource<Taxonomy>(loadTaxonomy);
  const videos = useResource(loadVideos);

  // The editor shows the server's draft until the brand changes something, then its own copy.
  const [edited, setEdited] = useState<StoreLayout | null>(null);
  const [dirty, setDirty] = useState(false);
  const layout = edited ?? state.data?.draft ?? null;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"" | "publish" | "discard">("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [which, setWhich] = useState<"draft" | "published">("draft");
  const [device, setDevice] = useState<"phone" | "desktop">("phone");
  const [preview, setPreview] = useState<StorePreviewData | null>(null);
  const [previewVersion, setPreviewVersion] = useState(0);
  const { setData: setState } = state;

  // Saves the draft a moment after the last change, so dragging and typing don't send a request each time.
  useEffect(() => {
    if (!token || !edited || !dirty) return;
    const problem = edited.sections.map((s, i) => sectionProblem(s, i + 1)).find(Boolean);
    if (problem) return;
    const t = setTimeout(async () => {
      setSaving(true);
      setError("");
      try {
        const next = await brandApi.saveStoreDraft(token, edited);
        setDirty(false);
        setState(() => next);
        setPreviewVersion((v) => v + 1);
      } catch (e) {
        setError(errorMessage(e));
      } finally {
        setSaving(false);
      }
    }, SAVE_AFTER_MS);
    return () => clearTimeout(t);
  }, [token, edited, dirty, setState]);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    brandApi
      .storePreview(token, which, controller.signal)
      .then(setPreview)
      .catch((e) => {
        if (!controller.signal.aborted) setError(errorMessage(e));
      });
    return () => controller.abort();
  }, [token, which, previewVersion]);

  const edit = useCallback((next: StoreLayout) => {
    setDirty(true);
    setEdited(next);
  }, []);

  const act = async (kind: "publish" | "discard") => {
    if (!token) return;
    setBusy(kind);
    setError("");
    try {
      const next = kind === "publish" ? await brandApi.publishStore(token) : await brandApi.discardStoreDraft(token);
      setDirty(false);
      setState(() => next);
      // Back to the server's copy, which is now the published (or discarded-to) layout.
      setEdited(null);
      setPreviewVersion((v) => v + 1);
      setConfirmDiscard(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy("");
    }
  };

  if (state.status === "error" && !state.data) {
    return (
      <BrandPage head={<BrandPageHeader eyebrow="Store" title="Your store page" />}>
        <Notice tone="error">{state.error}</Notice>
        <ActionButton variant="ghost" onClick={state.reload}>
          Try again
        </ActionButton>
      </BrandPage>
    );
  }

  const s = state.data;
  const unpublished = Boolean(s?.hasUnpublishedChanges) || dirty;
  const status = !s ? "" : s.publishedAt ? (unpublished ? "Unpublished changes" : `Published ${formatRelative(s.publishedAt)}`) : "Not published yet: shoppers see the standard store page";

  return (
    <BrandPage
      // Wide screens: the editor and the preview scroll side by side, each in its own column.
      bodyClassName="xl:flex xl:flex-col xl:space-y-0 xl:overflow-hidden xl:pb-0"
      head={
        <>
          <BrandPageHeader
            eyebrow="Store"
            title="Your store page"
            actions={
              <>
                <ActionButton variant="ghost" disabled={!s?.hasUnpublishedChanges || Boolean(busy)} onClick={() => setConfirmDiscard(true)}>
                  Discard changes
                </ActionButton>
                <ActionButton loading={busy === "publish"} disabled={!s || saving || Boolean(busy) || (Boolean(s.publishedAt) && !unpublished)} onClick={() => void act("publish")}>
                  Publish
                </ActionButton>
              </>
            }
          />

          <p className="flex items-center gap-2 text-xs text-muted" role="status">
            {saving ? <LoaderCircle className="size-3.5 animate-spin" aria-hidden /> : unpublished ? <span className="size-2 rounded-full bg-gold" aria-hidden /> : <Check className="size-3.5 text-green" aria-hidden />}
            {saving ? "Saving draft…" : status}
          </p>
          {error && <Notice tone="error">{error}</Notice>}
        </>
      }
    >
      <div className="grid gap-6 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,1fr)_440px]">
        <div data-page-scroll className="scroll-area min-w-0 space-y-6 xl:-ml-3 xl:min-h-0 xl:overflow-y-auto xl:pb-10 xl:pl-3 xl:pr-2">
          {s && <StoreUrlCard state={s} onChanged={(next) => setState(() => next)} />}

          <Panel title="Look" hint="From store settings">
            <div className="flex flex-wrap items-center gap-3">
              <ActionButton variant="ghost" onClick={() => setSettingsOpen(true)}>
                <Palette className="size-4" aria-hidden /> Edit banner, colour and announcement
              </ActionButton>
            </div>
            {layout && (
              <div className="mt-4 space-y-2">
                <p className="text-xs font-medium uppercase tracking-[0.08em] text-muted">Cover video</p>
                <CoverVideoPicker videos={videos.data ?? []} value={layout.coverVideo} onChange={(coverVideo) => edit({ ...layout, coverVideo })} />
              </div>
            )}
          </Panel>

          <Panel title="Pinned pieces" hint="Up to 8, shown first.">{layout ? <PinnedPicker value={layout.pinned} onChange={(pinned) => edit({ ...layout, pinned })} /> : <div className="shimmer h-24 rounded-xl" />}</Panel>

          <Panel title="Sections" hint="Drag to reorder">
            {layout ? (
              <SectionList
                sections={layout.sections}
                onChange={(sections) => edit({ ...layout, sections })}
                choices={{
                  collections: facets?.collections.map((c) => c.name) ?? [],
                  occasions: taxonomy.data?.occasions ?? [],
                  categories: taxonomy.data?.categories ?? [],
                  videos: videos.data ?? [],
                }}
              />
            ) : (
              <div className="shimmer h-40 rounded-xl" />
            )}
          </Panel>
        </div>

        <div className="scroll-area xl:min-h-0 xl:overflow-y-auto xl:pb-10">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <Segmented
              label="Which version"
              value={which}
              onChange={setWhich}
              options={[
                { id: "draft", label: "Draft" },
                { id: "published", label: "Live now" },
              ]}
            />
            <div role="radiogroup" aria-label="Preview size" className="flex gap-1">
              {(
                [
                  ["phone", Smartphone],
                  ["desktop", Monitor],
                ] as const
              ).map(([d, Icon]) => (
                <button key={d} type="button" role="radio" aria-checked={device === d} aria-label={d === "phone" ? "Phone" : "Desktop"} onClick={() => setDevice(d)} className={cn("flex size-9 items-center justify-center rounded-full border transition-colors", device === d ? "border-transparent chip-on" : "border-white/12 text-subtle hover:text-white")}>
                  <Icon className="size-4" aria-hidden />
                </button>
              ))}
            </div>
          </div>
          {brand ? <StorePreview brand={brand} data={preview} device={device} /> : <div className="shimmer h-[600px] rounded-[28px]" />}
          {s && (
            <a href={s.storeUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-xs text-accent-bright hover:text-white">
              Open your live store <ExternalLink className="size-3.5" aria-hidden />
            </a>
          )}
        </div>
      </div>

      <Modal open={confirmDiscard} onClose={() => setConfirmDiscard(false)} title="Discard your changes?">
        <p className="text-sm text-subtle">Your draft goes back to what shoppers see now. This can’t be undone.</p>
        <div className="mt-5 flex justify-end gap-2">
          <ActionButton variant="ghost" onClick={() => setConfirmDiscard(false)}>
            Keep editing
          </ActionButton>
          <ActionButton variant="danger" loading={busy === "discard"} onClick={() => void act("discard")}>
            Discard
          </ActionButton>
        </div>
      </Modal>
      <BrandSettings open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </BrandPage>
  );
}

function Panel({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="card-violet rounded-(--radius-panel) p-5">
      <h2 className="text-base font-medium text-white">{title}</h2>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

function CoverVideoPicker({ videos, value, onChange }: { videos: StoreVideo[]; value?: string; onChange: (url: string | undefined) => void }) {
  return (
    <ul className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
      <li>
        <button type="button" aria-pressed={!value} onClick={() => onChange(undefined)} className={cn("flex h-24 w-16 items-center justify-center rounded-lg border px-1 text-center text-[10px] leading-tight", !value ? "border-transparent chip-on" : "border-white/12 text-subtle hover:text-white")}>
          Banner photo
        </button>
      </li>
      {videos.map((v) => (
        <li key={v.id}>
          <button type="button" aria-pressed={value === v.url} aria-label={`Use ${v.title} as the cover`} onClick={() => onChange(v.url)} className={cn("relative block h-24 w-16 overflow-hidden rounded-lg ring-1", value === v.url ? "ring-2 ring-accent-bright" : "ring-white/15 opacity-70 hover:opacity-100")}>
            <video src={v.url} poster={v.poster} muted playsInline preload="metadata" className="size-full object-cover" />
          </button>
        </li>
      ))}
      {videos.length === 0 && <li className="self-center text-xs text-muted">Finished reels from AI Studio can be used as a moving cover.</li>}
    </ul>
  );
}

/** The store URL, a copy button, and changing it. The old URL keeps working. */
function StoreUrlCard({ state, onChanged }: { state: StoreBuilderState; onChanged: (s: StoreBuilderState) => void }) {
  const { token } = useAuth();
  const [editing, setEditing] = useState(false);
  const [slug, setSlug] = useState(state.slug);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const short = state.shortUrl.replace(/^https?:\/\//, "");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(state.shortUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked; the link is selectable */
    }
  };
  const save = async () => {
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      onChanged(await brandApi.changeStoreSlug(token, slug));
      setEditing(false);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title="Store link" hint={state.previousSlugs.length ? `Old links still work: ${state.previousSlugs.map((p) => `/${p}`).join(", ")}` : "Share it anywhere. Changing it keeps the old link working."}>
      {editing ? (
        <div className="space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row">
            <label className="flex min-w-0 flex-1 items-center gap-0 overflow-hidden rounded-xl border border-white/10 bg-control focus-within:border-accent-bright/70">
              <span className="pl-3.5 text-sm text-muted">{short.replace(new RegExp(`${state.slug}$`), "")}</span>
              <input autoFocus value={slug} maxLength={40} aria-label="Store link" onChange={(e) => setSlug(e.target.value)} className={cn(fieldClass, "border-0 bg-transparent pl-0 focus:ring-0")} />
            </label>
            <div className="flex gap-2">
              <ActionButton variant="ghost" onClick={() => setEditing(false)}>
                Cancel
              </ActionButton>
              <ActionButton loading={busy} disabled={!slug.trim() || slug === state.slug} onClick={() => void save()}>
                Save link
              </ActionButton>
            </div>
          </div>
          {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex min-w-0 items-center gap-2 rounded-full bg-white/[0.05] px-4 py-2 text-sm text-white">
            <Link2 className="size-4 shrink-0 text-accent-bright" aria-hidden />
            <span className="truncate">{short}</span>
          </span>
          <ActionButton variant="ghost" onClick={() => void copy()}>
            {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {copied ? "Copied" : "Copy"}
          </ActionButton>
          <ActionButton
            variant="ghost"
            onClick={() => {
              setSlug(state.slug);
              setError("");
              setEditing(true);
            }}
          >
            Change
          </ActionButton>
        </div>
      )}
    </Panel>
  );
}
