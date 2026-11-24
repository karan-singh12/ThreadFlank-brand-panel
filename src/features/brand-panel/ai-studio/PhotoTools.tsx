"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Download, ImagePlus, Shirt, Sparkles, Wand2, X } from "lucide-react";
import { ActionButton, Field, Notice } from "@/components/ui/Controls";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthProvider";
import { cn } from "@/lib/utils";
import { brandApi } from "../api";
import { BrandPageHeader } from "../BrandPageHeader";
import { useReadyPanel } from "../BrandPanelProvider";
import type { ModelShot, PhotoToolId } from "../types";
import { GarmentSearch, useGarmentPicker } from "../useGarmentPicker";
import { errorMessage, useResource } from "../useResource";
import { BackdropTile, loadModelPresets, loadModelShots } from "./model-tiles";
import { MAX_UPLOAD_MB, readAsDataUrl } from "./motion";

const loadTools = brandApi.photoTools;

/**
 * Photo tools (blueprint 3.4): background swap, ghost mannequin and ad creatives from a garment
 * photo the brand already has. Results join the model shots and the Content library.
 */
export function PhotoTools() {
  const { token } = useAuth();
  const { brand, setCredits } = useReadyPanel();
  const tools = useResource(loadTools);
  const presets = useResource(loadModelPresets);
  const shots = useResource(loadModelShots);
  const picker = useGarmentPicker();
  const fileRef = useRef<HTMLInputElement>(null);

  const [tool, setTool] = useState<PhotoToolId>("background");
  const [backdrop, setBackdrop] = useState("studio-white");
  const [format, setFormat] = useState<"square" | "story">("square");
  const [headline, setHeadline] = useState("");
  const [upload, setUpload] = useState<{ dataUrl: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [latest, setLatest] = useState<ModelShot | null>(null);

  const product = picker.selected;
  const photo = upload?.dataUrl ?? product?.images?.[0] ?? "";
  const cost = tools.data?.cost ?? 4;
  const available = tools.data?.available ?? true;
  const recent = (shots.data ?? []).filter((s) => s.modelId.startsWith("tool:")).slice(0, 12);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return setError(`Use a photo under ${MAX_UPLOAD_MB} MB.`);
    setUpload({ dataUrl: await readAsDataUrl(file), name: file.name });
    picker.pick(null);
    setError("");
  };

  const run = async () => {
    if (!token || !photo) return;
    setBusy(true);
    setError("");
    try {
      const customImageUrl = upload ? (await brandApi.uploadBase64(token, upload.dataUrl, upload.name)).url : undefined;
      const r = await brandApi.runPhotoTool(token, {
        tool,
        ...(customImageUrl ? { customImageUrl } : { garmentId: product!.id }),
        ...(tool !== "ghost" ? { backdropId: backdrop } : {}),
        ...(tool === "ad" ? { format, ...(headline.trim() ? { headline: headline.trim() } : {}) } : {}),
      });
      setCredits(r.remainingCredits);
      setLatest(r.shot);
      shots.reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <BrandPageHeader
        eyebrow="AI Studio"
        title="Photo tools"
        blurb="Turn a garment photo you already have into a new backdrop, a ghost-mannequin product shot or a ready-to-post ad."
        actions={
          <p className="glass-pill flex h-11 items-center gap-2 rounded-full px-5 text-sm text-white tabular-nums">
            {cost} credits each · <span className="font-medium">{brand.aiCredits} available</span>
          </p>
        }
      />
      {!available && <Notice tone="info">Photo tools aren&apos;t connected yet. Nothing will be charged; try again once the image engine is switched on.</Notice>}

      <div role="radiogroup" aria-label="Tool" className="grid gap-3 sm:grid-cols-3">
        {(tools.data?.tools ?? []).map((t) => (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={tool === t.id}
            onClick={() => setTool(t.id)}
            className={cn("rounded-2xl border p-4 text-left transition-colors", tool === t.id ? "border-accent-bright/70 bg-accent/10" : "border-white/10 bg-white/[0.03] hover:border-white/25")}
          >
            <p className="flex items-center gap-2 text-sm font-medium text-white">
              <Wand2 className="size-4 text-accent-bright" aria-hidden /> {t.label}
            </p>
            <p className="mt-1 text-xs text-muted">{t.blurb}</p>
          </button>
        ))}
        {tools.status === "loading" && [0, 1, 2].map((i) => <Skeleton key={i} className="h-20" />)}
      </div>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-medium text-white">1. The photo</h2>
          <div className="flex items-center gap-2">
            <GarmentSearch picker={picker} />
            <ActionButton variant="ghost" onClick={() => fileRef.current?.click()}>
              <ImagePlus className="size-4" aria-hidden /> Upload
            </ActionButton>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => void onFile(e.target.files?.[0])} />
          </div>
        </div>
        {upload ? (
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={upload.dataUrl} alt="" className="h-28 w-20 rounded-xl object-cover" />
            <p className="text-sm text-white">{upload.name}</p>
            <button type="button" onClick={() => setUpload(null)} aria-label="Remove upload" className="text-muted hover:text-white">
              <X className="size-4" />
            </button>
          </div>
        ) : (
          <ul className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {picker.list
              .filter((p) => p.images?.[0])
              .slice(0, 24)
              .map((p) => (
                <li key={p.id} className="flex-none">
                  <button type="button" aria-pressed={product?.id === p.id} onClick={() => picker.pick(p)} title={p.title} className={cn("relative block h-28 w-20 overflow-hidden rounded-xl ring-2", product?.id === p.id ? "ring-accent-bright" : "ring-transparent hover:ring-white/30")}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.images[0]} alt={p.title} className="size-full object-cover object-top" />
                  </button>
                </li>
              ))}
            {picker.list.length === 0 && !picker.searching && (
              <li className="flex items-center gap-2 text-sm text-muted">
                <Shirt className="size-4" aria-hidden /> Add a garment with a photo, or upload one.
              </li>
            )}
          </ul>
        )}
      </section>

      {tool !== "ghost" && (
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-white">2. {tool === "ad" ? "The setting" : "The new backdrop"}</h2>
          <div role="radiogroup" aria-label="Backdrop" className="flex flex-wrap gap-2">
            {(presets.data?.backdrops ?? []).map((b) => (
              <BackdropTile key={b.id} swatch={b.swatch} label={b.label} selected={backdrop === b.id} onSelect={() => setBackdrop(b.id)} />
            ))}
          </div>
        </section>
      )}

      {tool === "ad" && (
        <section className="grid gap-4 sm:grid-cols-[auto_1fr]">
          <div>
            <p className="mb-2 text-sm font-medium text-white">3. Format</p>
            <div role="radiogroup" aria-label="Format" className="glass-pill inline-flex rounded-full p-1">
              {(["square", "story"] as const).map((f) => (
                <button key={f} type="button" role="radio" aria-checked={format === f} onClick={() => setFormat(f)} className={cn("h-9 rounded-full px-4 text-sm", format === f ? "chip-on" : "text-subtle hover:text-white")}>
                  {f === "square" ? "Post 1:1" : "Story 9:16"}
                </button>
              ))}
            </div>
          </div>
          <Field label="Headline (optional, printed on the ad)" value={headline} onChange={(e) => setHeadline(e.target.value)} maxLength={60} placeholder="The Diwali Edit is here" />
        </section>
      )}

      {error && <Notice tone="error">{error}</Notice>}
      <ActionButton loading={busy} disabled={!photo || busy || !available} onClick={() => void run()}>
        <Sparkles className="size-4" aria-hidden /> Create · {cost} credits
      </ActionButton>

      {latest && (
        <div className="flex flex-wrap items-start gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={latest.imageUrl} alt={latest.modelLabel} className="max-h-[420px] rounded-xl object-contain" />
          <div className="space-y-2">
            <p className="text-sm font-medium text-white">{latest.modelLabel} ready</p>
            <a href={latest.imageUrl} target="_blank" rel="noreferrer" download className="inline-flex items-center gap-1.5 text-sm text-accent-bright hover:underline">
              <Download className="size-4" aria-hidden /> Download
            </a>
            <p className="text-xs text-muted">
              Also saved to your <Link href="/library" className="text-accent-bright hover:underline">Content library</Link>.
            </p>
          </div>
        </div>
      )}

      {recent.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-medium text-white">Recent</h2>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {recent.map((s) => (
              <li key={s.id}>
                <a href={s.imageUrl} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-xl border border-white/10" title={s.modelLabel}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.imageUrl} alt={s.modelLabel} loading="lazy" className="aspect-[3/4] w-full object-cover" />
                </a>
                <p className="mt-1 truncate text-[11px] text-muted">{s.modelLabel}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
