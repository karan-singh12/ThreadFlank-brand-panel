"use client";

import Link from "next/link";
import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { Camera, Download, Shirt, Sparkles, Trash2, Upload, X } from "lucide-react";
import { ActionButton, Label, Notice, Segmented } from "@/components/ui/Controls";
import { ErrorState } from "@/components/ui/EmptyState";
import { Photo } from "@/components/ui/Photo";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthProvider";
import { assetUrl } from "@/lib/api/config";
import { cn } from "@/lib/utils";
import { brandApi } from "../api";
import { BrandPageHeader } from "../BrandPageHeader";
import { useReadyPanel } from "../BrandPanelProvider";
import { GarmentSearch, useGarmentPicker } from "../useGarmentPicker";
import type { ModelShot } from "../types";
import { errorMessage, useResource } from "../useResource";
import { MAX_UPLOAD_MB, readAsDataUrl } from "./motion";
import { BackdropTile, PresetPhoto, PresetTile, loadModelPresets, loadModelShots, loadModelStatus } from "./model-tiles";

const MAX_DIRECTION = 300;

/**
 * Model shoot: a flat garment photo goes in, the piece worn by a model comes out.
 *
 * The cast, the poses, the sets and the price all come from the backend, so the panel never has its
 * own idea of what a shoot costs or which models exist. A render answers in one call — there is no
 * job to poll — so the button waits, and either a photograph lands in the gallery or the credits
 * come straight back with the reason.
 */
export function ModelStudio() {
  const { token } = useAuth();
  const { brand, products, setCredits } = useReadyPanel();
  const picker = useGarmentPicker();
  const presets = useResource(loadModelPresets);
  const status = useResource(loadModelStatus);
  const shots = useResource(loadModelShots);

  const [upload, setUpload] = useState<{ dataUrl: string; name: string } | null>(null);
  const [modelId, setModelId] = useState("");
  const [poseId, setPoseId] = useState("");
  const [backdropId, setBackdropId] = useState("");
  const [framingId, setFramingId] = useState("full");
  const [direction, setDirection] = useState("");
  const [shooting, setShooting] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<ModelShot | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const cast = presets.data;
  const cost = status.data?.cost ?? cast?.cost ?? 6;
  const models = useMemo(() => cast?.models ?? [], [cast]);
  const poses = useMemo(() => cast?.poses ?? [], [cast]);
  const backdrops = useMemo(() => cast?.backdrops ?? [], [cast]);
  const framings = useMemo(() => cast?.framings ?? [], [cast]);

  // Nothing is chosen until the cast arrives, so the first of each list is the default.
  const model = models.find((m) => m.id === modelId) ?? models[0];
  const pose = poses.find((p) => p.id === poseId) ?? poses[0];
  const backdrop = backdrops.find((b) => b.id === backdropId) ?? backdrops[0];
  const framing = framings.find((f) => f.id === framingId) ?? framings[0];

  const product = picker.selected;
  const garment = upload?.dataUrl ?? product?.images?.[0] ?? "";
  const garmentName = upload?.name.replace(/\.[^.]+$/, "") ?? product?.title ?? "";

  const gallery = shots.data ?? [];
  const canAfford = brand.aiCredits >= cost;
  const ready = Boolean(status.data?.available && model && pose && backdrop && garment && canAfford && !shooting);

  const onUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Choose an image file (JPG, PNG or WebP).");
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return setError(`That photo is over ${MAX_UPLOAD_MB} MB. Choose a smaller one.`);
    try {
      setUpload({ dataUrl: await readAsDataUrl(file), name: file.name });
      setError("");
    } catch {
      setError("We couldn't read that photo. Try another one.");
    }
  };

  const { setData: setShots } = shots;
  const shoot = async () => {
    if (!token || !ready || !model || !pose || !backdrop) return;
    setShooting(true);
    setError("");
    try {
      // An uploaded photo is stored first, so the shot keeps working after this browser tab closes.
      const customImageUrl = upload ? (await brandApi.uploadBase64(token, upload.dataUrl, upload.name)).url : undefined;
      const result = await brandApi.createModelShot(token, {
        ...(customImageUrl ? { customImageUrl } : product ? { garmentId: product.id } : {}),
        modelId: model.id,
        poseId: pose.id,
        backdropId: backdrop.id,
        framingId: framing?.id,
        ...(direction.trim() ? { direction: direction.trim() } : {}),
      });
      setShots((prev) => [result.shot, ...(prev ?? [])]);
      setCredits(result.remainingCredits);
      setOpen(result.shot);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setShooting(false);
    }
  };

  const remove = async (id: string) => {
    if (!token) return;
    const keep = gallery;
    setShots((prev) => (prev ?? []).filter((s) => s.id !== id));
    if (open?.id === id) setOpen(null);
    try {
      await brandApi.deleteModelShot(token, id);
    } catch (e) {
      setShots(() => keep); // put it back; the server still has it
      setError(errorMessage(e));
    }
  };

  return (
    <div className="space-y-6">
      <BrandPageHeader
        eyebrow="AI Studio"
        title="Model shoot"
        blurb="A flat photo in, the piece worn by a model out — your own garment, on the body and the set you pick."
        actions={
          <p className="glass-pill flex h-11 items-center gap-2 rounded-full px-5 text-sm text-white tabular-nums">
            {cost} credits per shot · <span className="font-medium">{brand.aiCredits} available</span> ·{" "}
            <Link href="/billing" className="text-accent-bright hover:underline">
              Buy more
            </Link>
          </p>
        }
      />

      {presets.status === "error" && <ErrorState message={presets.error} onRetry={presets.reload} />}
      {status.data && !status.data.available && (
        <Notice tone="info">Model shoots are not connected yet. You can set one up and look at it; nothing is charged until the studio can render.</Notice>
      )}
      {status.data?.available && !canAfford && (
        <Notice tone="info">
          A shot costs {cost} credits and you have {brand.aiCredits}.{" "}
          <Link href="/billing" className="text-accent-bright hover:underline">
            Buy a credit pack
          </Link>{" "}
          to keep shooting.
        </Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}

      <div className="grid grid-cols-1 items-start gap-8 rounded-(--radius-panel) bg-white/[0.02] p-5 ring-1 ring-white/[0.06] sm:p-6 lg:grid-cols-12">
        {/* ── The shot as set up so far ── */}
        <div className="flex flex-col items-center gap-3 lg:sticky lg:top-24 lg:col-span-5">
          <div
            className="relative w-full max-w-[320px] overflow-hidden rounded-2xl shadow-2xl ring-1 ring-white/10"
            style={{ aspectRatio: "3 / 4", background: backdrop?.swatch ?? "#1a1a2e" }}
          >
            {shooting ? (
              <span className="absolute inset-0 grid place-items-center bg-black/45 text-center">
                <span className="flex flex-col items-center gap-2.5 px-6">
                  <Sparkles className="size-6 animate-pulse text-accent-bright" aria-hidden />
                  <span className="text-sm text-white">Shooting your piece</span>
                  <span className="text-[11px] text-white/60">A model shot takes up to a minute</span>
                </span>
              </span>
            ) : (
              <>
                {/* The chosen model standing on the chosen set: what the render is being asked for. */}
                <span className="absolute inset-x-0 bottom-0 top-[4%]">
                  <PresetPhoto src={model?.previewUrl} alt={model ? `${model.label} model` : "Model"} className="object-contain object-bottom drop-shadow-[0_12px_28px_rgba(0,0,0,0.6)]" />
                </span>
                <span aria-hidden className="absolute inset-x-0 bottom-0 h-[22%] bg-gradient-to-t from-black/55 to-transparent" />

                {/* The piece itself, shown as the piece — not smeared over the body as a fake drape. */}
                {garment ? (
                  <span className="absolute bottom-3 left-3 right-3 flex items-center gap-2.5 rounded-xl bg-black/55 p-2 backdrop-blur">
                    <span className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-white/10">
                      <Photo src={garment} alt="" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[11px] font-medium text-white">{garmentName || "Your piece"}</span>
                      <span className="block truncate text-[10px] text-white/65">
                        {model?.label} · {pose?.label} · {framing?.label}
                      </span>
                    </span>
                  </span>
                ) : (
                  <span className="absolute inset-x-0 bottom-4 text-center text-[11px] text-white/70">Add a garment photo to shoot</span>
                )}
              </>
            )}
          </div>
          <p className="max-w-[320px] text-center text-[11px] text-muted">{backdrop?.label ?? "Set"}</p>
        </div>

        {/* ── Set-up ── */}
        <div className="space-y-6 lg:col-span-7">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3 text-xs">
              <Label>Garment</Label>
              {upload && (
                <button type="button" onClick={() => setUpload(null)} className="text-accent-bright hover:underline">
                  Clear
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className={cn(
                "flex w-full items-center gap-3 rounded-2xl border border-dashed px-4 py-4 text-left transition-colors",
                upload ? "border-accent bg-accent/15" : "border-white/20 hover:border-accent-bright hover:bg-accent/5"
              )}
            >
              <span className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/[0.06]">
                {upload ? <Photo src={upload.dataUrl} alt="" /> : <Upload className="size-5 text-accent-bright" strokeWidth={1.75} aria-hidden />}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-white">{upload ? upload.name : "Upload a photo"}</span>
                <span className="block text-[11px] text-muted">The piece on its own, flat or on a hanger</span>
              </span>
            </button>
            <input ref={fileRef} type="file" accept="image/*" onChange={onUpload} className="hidden" />

            {products.length > 0 && (
              <>
                <p className="text-[11px] text-muted">or pick from your catalog</p>
                <GarmentSearch picker={picker} />
                <div className="no-scrollbar flex items-center gap-2.5 overflow-x-auto pb-1">
                  {picker.list.map((p) => {
                    const on = !upload && product?.id === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => {
                          picker.pick(p);
                          setUpload(null);
                        }}
                        className={cn(
                          "flex shrink-0 items-center gap-2.5 rounded-xl border p-1.5 pr-3 text-left transition-colors",
                          on ? "border-accent bg-accent/20 ring-1 ring-accent" : "border-white/[0.06] bg-white/[0.02] hover:border-white/15"
                        )}
                      >
                        <span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-black/40">
                          {p.images?.[0] ? <Photo src={p.images[0]} alt={p.title} /> : <Shirt className="size-4 text-muted" aria-hidden />}
                        </span>
                        <span className="min-w-0 max-w-[130px]">
                          <span className="block truncate text-[11px] font-medium text-white">{p.title}</span>
                          <span className="block truncate text-[10px] text-muted">{p.category}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          <div className="space-y-2.5">
            <Label>Model</Label>
            {presets.status === "loading" ? (
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="aspect-[3/4] rounded-2xl" />
                ))}
              </div>
            ) : (
              <div role="radiogroup" aria-label="Model" className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                {models.map((m) => (
                  <PresetTile key={m.id} previewUrl={m.previewUrl} label={m.label} sublabel={m.blurb} selected={m.id === model?.id} onSelect={() => setModelId(m.id)} />
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            <Label>Pose</Label>
            <div role="radiogroup" aria-label="Pose" className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1">
              {poses.map((p) => (
                <PresetTile key={p.id} previewUrl={p.previewUrl} label={p.label} selected={p.id === pose?.id} onSelect={() => setPoseId(p.id)} className="w-[96px] shrink-0" />
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <Label>Backdrop</Label>
            <div role="radiogroup" aria-label="Backdrop" className="flex flex-wrap gap-2.5">
              {backdrops.map((b) => (
                <BackdropTile key={b.id} swatch={b.swatch} label={b.label} selected={b.id === backdrop?.id} onSelect={() => setBackdropId(b.id)} />
              ))}
            </div>
            <p className="text-[11px] text-muted">{backdrop?.label}</p>
          </div>

          {framings.length > 0 && (
            <div className="space-y-2.5">
              <Label>Framing</Label>
              <Segmented
                options={framings.map((f) => ({ id: f.id, label: f.label }))}
                value={framing?.id ?? framings[0].id}
                onChange={setFramingId}
                label="Framing"
              />
            </div>
          )}

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <Label>Art direction (optional)</Label>
              <span className="text-[11px] text-muted tabular-nums">
                {direction.length}/{MAX_DIRECTION}
              </span>
            </div>
            <textarea
              value={direction}
              onChange={(e) => setDirection(e.target.value.slice(0, MAX_DIRECTION))}
              rows={2}
              placeholder="Styled with gold jhumkas and a soft centre parting"
              aria-label="Art direction"
              className="w-full resize-none rounded-xl bg-white/[0.04] px-3.5 py-2.5 text-sm text-white outline-none ring-1 ring-white/10 transition placeholder:text-muted focus:ring-accent-bright"
            />
          </div>

          <ActionButton onClick={shoot} disabled={!ready} className="h-12 w-full">
            <Sparkles className="size-4" aria-hidden />
            {shooting ? "Shooting…" : `Shoot the model · ${cost} credits`}
          </ActionButton>
        </div>
      </div>

      <section aria-label="Your model shots" className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-medium text-white">
          <Camera className="size-4 text-accent-bright" aria-hidden /> Your model shots
        </h2>
        {shots.status === "loading" ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="aspect-[3/4] rounded-2xl" />
            ))}
          </div>
        ) : gallery.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-muted">Finished shots appear here, ready to drop into a video.</p>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {gallery.map((s) => (
              <figure key={s.id} className="group relative overflow-hidden rounded-2xl ring-1 ring-white/10">
                <button type="button" onClick={() => setOpen(s)} className="block aspect-[3/4] w-full" aria-label={`Open ${s.modelLabel}, ${s.poseLabel}`}>
                  <Photo src={s.imageUrl} alt={`${s.modelLabel}, ${s.poseLabel}`} />
                </button>
                <figcaption className="flex items-center justify-between gap-2 bg-white/[0.03] px-2.5 py-1.5">
                  <span className="min-w-0 text-[10px] leading-tight text-subtle">
                    <span className="block truncate text-white">{s.modelLabel}</span>
                    <span className="block truncate">
                      {s.poseLabel} · {s.backdropLabel}
                    </span>
                  </span>
                  <button type="button" onClick={() => remove(s.id)} aria-label="Delete this shot" className="shrink-0 rounded-lg p-1 text-muted transition-colors hover:bg-white/10 hover:text-white">
                    <Trash2 className="size-3.5" aria-hidden />
                  </button>
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>

      {open && (
        <div role="dialog" aria-modal="true" aria-label="Model shot" className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4 backdrop-blur-sm" onClick={() => setOpen(null)}>
          <div className="w-full max-w-md space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="overflow-hidden rounded-2xl ring-1 ring-white/15">
              <Photo src={open.imageUrl} alt={`${open.modelLabel}, ${open.poseLabel}`} />
            </div>
            <div className="flex items-center gap-2">
              <a
                href={assetUrl(open.imageUrl)}
                download
                className="glass-pill flex h-11 flex-1 items-center justify-center gap-2 rounded-full text-sm text-white transition-colors hover:bg-white/10"
              >
                <Download className="size-4" aria-hidden /> Download
              </a>
              <button
                type="button"
                onClick={() => setOpen(null)}
                aria-label="Close"
                className="glass-pill flex size-11 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
            <p className="text-center text-[11px] text-muted">
              {open.modelLabel} · {open.poseLabel} · {open.backdropLabel} · {open.framingLabel}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
