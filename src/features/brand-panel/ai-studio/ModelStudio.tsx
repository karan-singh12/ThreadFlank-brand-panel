"use client";

import Link from "next/link";
import { forwardRef, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { Camera, Check, Download, Eye, Plus, RefreshCw, Shirt, Trash2, Upload, UserRound, X } from "lucide-react";
import { Photo } from "@/components/ui/Photo";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/features/auth/AuthProvider";
import { assetUrl } from "@/lib/api/config";
import { cn, formatRupee } from "@/lib/utils";
import { brandApi } from "../api";
import { useReadyPanel } from "../BrandPanelProvider";
import type { AvatarInput, BrandAvatar, ModelShot } from "../types";
import { GarmentSearch, useGarmentPicker } from "../useGarmentPicker";
import { errorMessage, useResource } from "../useResource";
import { AVATAR_FALLBACK, AvatarBuilder, BODY_FALLBACK, skinTint } from "./AvatarBuilder";
import { BackdropTile, loadModelPresets, loadModelShots, loadModelStatus } from "./model-tiles";
import { MAX_UPLOAD_MB, readAsDataUrl } from "./motion";
import { PhoneShell } from "./PhonePreview";
import { DESIGNS, SHOW_SAMPLES, isSampleId, sampleAvatars, sampleShots } from "./samples";
import { Chip, ErrorBar, Hint, MediaBadge, Section, StudioButton, StudioInput, Switcher, Workspace, pickRing } from "./studio-ui";

const loadAvatars = brandApi.avatars;
/** Models one fit check shoots the same outfit on at once. */
const MAX_FIT = 4;

type Outfit = { image: string; name: string; garmentId?: string; upload?: { dataUrl: string; name: string }; sample?: boolean };

/**
 * Model studio: the brand builds its own models once, then shoots any outfit on them, including a
 * design that isn't made yet (a sketch, a flat-lay, a sample). A fit check shoots one outfit on up to
 * four models side by side, so a piece can be judged across bodies before stock is ordered.
 */
export function ModelStudio({ hidden }: { hidden?: boolean }) {
  const { token } = useAuth();
  const { brand, setCredits } = useReadyPanel();
  const presets = useResource(loadModelPresets);
  const status = useResource(loadModelStatus);
  const shots = useResource(loadModelShots);
  const avatars = useResource(loadAvatars);

  const [picked, setPicked] = useState<string[]>([]);
  const [outfit, setOutfit] = useState<Outfit | null>(null);
  const [poseId, setPoseId] = useState("");
  const [backdropId, setBackdropId] = useState("");
  const [framingId, setFramingId] = useState("full");
  const [direction, setDirection] = useState("");
  const [shooting, setShooting] = useState<{ done: number; of: number } | null>(null);
  const [batch, setBatch] = useState<ModelShot[]>([]);
  const [error, setError] = useState("");
  const [building, setBuilding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [buildError, setBuildError] = useState("");
  const [rendering, setRendering] = useState<string | null>(null);
  const castRef = useRef<HTMLElement>(null);

  const cast = presets.data;
  const cost = status.data?.cost ?? cast?.cost ?? 6;
  const available = Boolean(status.data?.available);
  const options = cast?.avatar ?? AVATAR_FALLBACK;
  const bodies = cast?.models?.length ? cast.models : BODY_FALLBACK;
  const poses = useMemo(() => cast?.poses ?? [], [cast]);
  const backdrops = useMemo(() => cast?.backdrops ?? [], [cast]);
  const framings = useMemo(() => cast?.framings ?? [], [cast]);
  const pose = poses.find((p) => p.id === poseId) ?? poses[0];
  const backdrop = backdrops.find((b) => b.id === backdropId) ?? backdrops[0];
  const framing = framings.find((f) => f.id === framingId) ?? framings[0];

  // Samples stand in (development only) until the brand has models and shoots of its own.
  const realModels = useMemo(() => avatars.data ?? [], [avatars.data]);
  const sampleModels = SHOW_SAMPLES && avatars.status !== "loading" && realModels.length === 0;
  const models = useMemo(() => (sampleModels ? sampleAvatars() : realModels), [sampleModels, realModels]);
  const realShots = useMemo(() => shots.data ?? [], [shots.data]);
  const gallery = useMemo(() => (SHOW_SAMPLES && shots.status !== "loading" && realShots.length === 0 ? sampleShots() : realShots), [shots.status, realShots]);

  // Until the brand picks, the newest model is on set, so the stage is never empty.
  const picks = picked.length ? picked : models[0] ? [models[0].id] : [];
  const chosen = picks.map((id) => models.find((m) => m.id === id)).filter((m): m is BrandAvatar => Boolean(m));
  const total = cost * Math.max(1, chosen.length);
  const canRun = Boolean(available && chosen.length && outfit && pose && backdrop && brand.aiCredits >= total && !shooting);
  const showing = batch.length > 0 || Boolean(shooting);

  const toggle = (id: string) => setPicked(() => (picks.includes(id) ? picks.filter((x) => x !== id) : picks.length >= MAX_FIT ? picks : [...picks, id]));

  const { setData: setAvatars } = avatars;
  const save = async (input: AvatarInput) => {
    if (!token) return;
    setSaving(true);
    setBuildError("");
    try {
      const res = await brandApi.createAvatar(token, input);
      setAvatars((prev) => [res.avatar, ...(prev ?? [])]);
      if (res.remainingCredits !== null) setCredits(res.remainingCredits);
      setPicked((list) => [res.avatar.id, ...list].slice(0, MAX_FIT));
      setBuilding(false);
      if (res.portraitError) setError(`${res.avatar.name} is saved. ${res.portraitError}`);
    } catch (e) {
      setBuildError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const renderPortrait = async (m: BrandAvatar) => {
    if (!token || isSampleId(m.id)) return;
    setRendering(m.id);
    setError("");
    try {
      const res = await brandApi.renderAvatarPortrait(token, m.id);
      setAvatars((prev) => (prev ?? []).map((a) => (a.id === m.id ? res.avatar : a)));
      setCredits(res.remainingCredits);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setRendering(null);
    }
  };

  const removeModel = async (m: BrandAvatar) => {
    if (!token || isSampleId(m.id) || !confirm(`Delete ${m.name}? Shoots already taken stay.`)) return;
    try {
      await brandApi.deleteAvatar(token, m.id);
      setAvatars((prev) => (prev ?? []).filter((a) => a.id !== m.id));
      setPicked((list) => list.filter((id) => id !== m.id));
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const onUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Choose an image file (JPG, PNG or WebP).");
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return setError(`That photo is over ${MAX_UPLOAD_MB} MB.`);
    try {
      const dataUrl = await readAsDataUrl(file);
      setOutfit({ image: dataUrl, name: file.name.replace(/\.[^.]+$/, ""), upload: { dataUrl, name: file.name } });
      setError("");
    } catch {
      setError("We couldn't read that photo. Try another one.");
    }
  };

  const { setData: setShots } = shots;
  const shoot = async () => {
    if (!token || !canRun || !outfit || !pose || !backdrop) return;
    if (chosen.some((m) => isSampleId(m.id)) || outfit.sample) {
      setError("Sample models and designs are for the preview only. Create your own model and use your own design.");
      return;
    }
    setError("");
    setBatch([]);
    setShooting({ done: 0, of: chosen.length });
    try {
      // An uploaded design is stored once and shared by every model in the fit check.
      const customImageUrl = outfit.upload ? (await brandApi.uploadBase64(token, outfit.upload.dataUrl, outfit.upload.name)).url : undefined;
      const made: ModelShot[] = [];
      for (const m of chosen) {
        const res = await brandApi.createModelShot(token, {
          ...(outfit.garmentId ? { garmentId: outfit.garmentId } : { customImageUrl: customImageUrl ?? outfit.image }),
          avatarId: m.id,
          poseId: pose.id,
          backdropId: backdrop.id,
          framingId: framing?.id,
          ...(direction.trim() ? { direction: direction.trim() } : {}),
        });
        made.push(res.shot);
        setBatch([...made]);
        setShots((prev) => [res.shot, ...(prev ?? [])]);
        setCredits(res.remainingCredits);
        setShooting({ done: made.length, of: chosen.length });
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setShooting(null);
    }
  };

  const removeShot = async (id: string) => {
    if (!token || isSampleId(id)) return;
    const keep = realShots;
    setShots((prev) => (prev ?? []).filter((s) => s.id !== id));
    setBatch((b) => b.filter((s) => s.id !== id));
    try {
      await brandApi.deleteModelShot(token, id);
    } catch (e) {
      setShots(() => keep);
      setError(errorMessage(e));
    }
  };

  const swatchOf = (m: BrandAvatar) => options.skinTones.find((s) => s.id === m.skinTone)?.swatch ?? "#a8774f";

  const setLine = [pose?.label, backdrop?.label, framing?.label].filter(Boolean).join(" · ");

  // What still stands between the brand and the Shoot button, shown beside it so a grey button is never a mystery.
  const shortOfCredits = available && brand.aiCredits < total;
  const checklist = [
    { id: "model", label: chosen.length > 1 ? `${chosen.length} models picked` : chosen.length ? `Model: ${chosen[0].name}` : "Pick a model", done: chosen.length > 0 },
    { id: "outfit", label: outfit ? `Outfit: ${outfit.name}` : "Add an outfit", done: Boolean(outfit) },
    { id: "look", label: setLine || "Pick a pose and backdrop", done: Boolean(pose && backdrop) },
    { id: "credits", label: shortOfCredits ? `Needs ${total} credits, you have ${brand.aiCredits}` : `${total} credits · ${brand.aiCredits} left`, done: !shortOfCredits },
  ];
  const lookDone = Boolean(pose && backdrop);

  return (
    <>
      {/* Phones: the page scrolls as a whole (no inner scroller), with the steps first and the phone
          preview after them. Tablets and up: one screen, the phone on the left, the steps scrolling. */}
      <div className={cn("flex flex-col gap-4 md:min-h-0 md:flex-1 md:flex-row md:gap-5 md:pb-4", hidden && "hidden")}>
        {/* ── Left: the phone, showing what's on set, then what came back ── */}
        <div id="model-preview" className="studio-phone-col order-last flex h-[min(70dvh,560px)] shrink-0 scroll-mt-[calc(var(--app-header)+1rem)] flex-col md:order-none md:h-auto">
          <PhoneShell className="min-h-0 flex-1">
            <PhoneStage
              brandName={brand.name}
              chosen={chosen}
              outfit={outfit}
              batch={batch}
              shooting={shooting}
              showing={showing}
              setLine={setLine}
              swatchOf={swatchOf}
              onEmpty={() => castRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
            />
          </PhoneShell>
        </div>

        {/* ── Right: four numbered steps, then the gallery ── */}
        <Workspace bare className="relative flex flex-col md:min-h-0 md:min-w-0 md:flex-1 md:overflow-hidden">
          {error && <ErrorBar message={error} onClose={() => setError("")} />}

          <div className="scroll-area space-y-3 md:min-h-0 md:flex-1 md:overflow-y-auto md:pb-4 md:pr-6">
            {/* Phones only: the preview sits below the steps, so say it's there. */}
            <a href="#model-preview" className="flex h-10 items-center justify-center gap-2 rounded-full border border-edge bg-field text-sm font-medium text-fg md:hidden">
              <Eye className="size-4" aria-hidden />
              Preview on phone
            </a>

            <StepCard n={1} title="Model" done={chosen.length > 0} meta={`${chosen.length} of ${MAX_FIT} picked`} ref={castRef}>
              <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 xl:grid-cols-5">
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setBuildError("");
                      setBuilding(true);
                    }}
                    disabled={realModels.length >= options.max}
                    className="flex aspect-3/4 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-edge bg-field px-2 text-center transition-colors hover:border-fg-3 disabled:opacity-40"
                  >
                    <span className="flex size-10 items-center justify-center rounded-full bg-pick text-ink-strong">
                      <Plus className="size-5" aria-hidden />
                    </span>
                    <span className="space-y-0.5">
                      <span className="block text-xs font-semibold text-fg">New model</span>
                      <span className="block text-[11px] leading-tight text-fg-3">Body, skin, age, hair</span>
                    </span>
                  </button>
                </li>
                {avatars.status === "loading"
                  ? Array.from({ length: 3 }, (_, i) => (
                      <li key={i}>
                        <Skeleton className="aspect-3/4 w-full" />
                      </li>
                    ))
                  : models.map((m) => (
                      <li key={m.id}>
                        <ModelCard
                          model={m}
                          swatch={swatchOf(m)}
                          ageLabel={options.ages.find((a) => a.id === m.ageRange)?.label ?? m.ageRange}
                          on={picks.includes(m.id)}
                          order={picks.indexOf(m.id)}
                          rendering={rendering === m.id}
                          canRender={available}
                          cost={cost}
                          onToggle={() => {
                            toggle(m.id);
                            setBatch([]);
                          }}
                          onRender={() => renderPortrait(m)}
                          onDelete={() => removeModel(m)}
                        />
                      </li>
                    ))}
              </ul>
            </StepCard>

            <StepCard n={2} title="Outfit" done={Boolean(outfit)} meta={outfit ? outfit.name : "A design or catalog piece"}>
              <OutfitPicker
                outfit={outfit}
                onPick={(o) => {
                  setOutfit(o);
                  setBatch([]);
                }}
                onUpload={onUpload}
              />
            </StepCard>

            <StepCard n={3} title="Look" done={lookDone} meta={setLine || undefined}>
              <div className="space-y-6">
                {presets.status === "loading" ? (
                  <Skeleton className="h-24" />
                ) : (
                  <>
                    <Section label="Pose">
                      <div role="radiogroup" aria-label="Pose" className="flex flex-wrap gap-2">
                        {poses.map((p) => (
                          <Chip key={p.id} role="radio" aria-checked={pose?.id === p.id} on={pose?.id === p.id} onClick={() => setPoseId(p.id)}>
                            {p.label}
                          </Chip>
                        ))}
                      </div>
                    </Section>
                    <Section label="Backdrop" meta={backdrop?.label}>
                      <div role="radiogroup" aria-label="Backdrop" className="flex flex-wrap gap-3">
                        {backdrops.map((b) => (
                          <div key={b.id} className="flex w-16 flex-col items-center gap-1.5">
                            <BackdropTile swatch={b.swatch} label={b.label} selected={backdrop?.id === b.id} onSelect={() => setBackdropId(b.id)} />
                            <span aria-hidden className={cn("line-clamp-2 text-center text-[11px] leading-tight", backdrop?.id === b.id ? "font-medium text-fg" : "text-fg-3")}>
                              {b.label}
                            </span>
                          </div>
                        ))}
                      </div>
                    </Section>
                    {framings.length > 0 && (
                      <Section label="Framing">
                        <Switcher label="Framing" value={framing?.id ?? ""} onChange={setFramingId} options={framings.map((f) => ({ id: f.id, label: f.label }))} />
                      </Section>
                    )}
                  </>
                )}
                <StudioInput label="Direction (optional)" value={direction} onChange={setDirection} max={300} placeholder="Gold jhumkas, hair tucked behind one ear" />
              </div>
            </StepCard>

            {/* Step 4: a summary with what is still missing, the cost, and the Shoot button. */}
            <StepCard n={4} title="Shoot" done={canRun} meta={chosen.length > 1 ? `Fit check on ${chosen.length} models` : undefined}>
              <ul className="space-y-2">
                {checklist.map((c) => (
                  <li key={c.id} className="flex items-center gap-2.5 text-sm">
                    <span
                      aria-hidden
                      className={cn("flex size-5 shrink-0 items-center justify-center rounded-full", c.done ? "bg-pick text-ink-strong" : "border border-dashed border-fg-3 text-fg-3")}
                    >
                      {c.done ? <Check className="size-3" strokeWidth={3} /> : null}
                    </span>
                    <span className={cn("min-w-0 truncate", c.done ? "text-fg-2" : "font-medium text-fg")}>
                      <span className="sr-only">{c.done ? "Done: " : "To do: "}</span>
                      {c.label}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <StudioButton onClick={shoot} loading={Boolean(shooting)} disabled={!canRun} className="h-11 flex-1 px-5">
                  {!shooting && <Camera className="size-4" aria-hidden />}
                  {shooting ? `Shooting ${Math.min(shooting.done + 1, shooting.of)} of ${shooting.of}…` : `Shoot · ${total} credits`}
                </StudioButton>
                {shortOfCredits && (
                  <Link href="/billing" className="flex h-11 items-center rounded-full border border-edge px-4 text-sm font-medium text-fg hover:bg-field-hi">
                    Buy a pack
                  </Link>
                )}
              </div>
              {status.status === "ready" && !available && <Hint className="mt-3 text-center">Image rendering is offline on this server. Nothing is charged.</Hint>}
            </StepCard>

            {/* Results */}
            <section aria-labelledby="model-shoots" className="pt-3">
              <div className="flex items-center gap-2 px-1 pb-3">
                <h2 id="model-shoots" className="text-sm font-semibold text-fg">
                  Your shoots
                </h2>
                {gallery.length > 0 && <span className="text-xs tabular-nums text-fg-3">{gallery.length}</span>}
              </div>
              {shots.status === "loading" ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                  {Array.from({ length: 6 }, (_, i) => (
                    <Skeleton key={i} className="aspect-3/4" />
                  ))}
                </div>
              ) : gallery.length === 0 ? (
                <p className="rounded-xl border border-dashed border-edge px-4 py-10 text-center text-sm text-fg-3">Your shoots land here.</p>
              ) : (
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                  {gallery.map((s) => {
                    const m = models.find((x) => x.id === s.avatarId);
                    return (
                      <li key={s.id} className="group relative overflow-hidden rounded-xl border border-edge bg-field">
                        <div className="relative aspect-3/4">
                          <Photo src={s.imageUrl} alt={`${s.modelLabel}, ${s.poseLabel}`} className="object-top" />
                          {/* The design it started from */}
                          <span className="absolute left-2 top-2 size-9 overflow-hidden rounded-lg bg-field shadow-sm ring-2 ring-pick">
                            <Photo src={s.sourceImageUrl} alt="" />
                          </span>
                          {!isSampleId(s.id) && (
                            <span className="absolute right-1.5 top-1.5 flex gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
                              <a href={assetUrl(s.imageUrl)} download aria-label="Download" className="flex size-9 items-center justify-center rounded-full bg-black/60 text-snow backdrop-blur-sm hover:bg-black/80">
                                <Download className="size-4" aria-hidden />
                              </a>
                              <button type="button" onClick={() => removeShot(s.id)} aria-label="Delete shoot" className="flex size-9 items-center justify-center rounded-full bg-black/60 text-snow backdrop-blur-sm hover:text-red-300">
                                <Trash2 className="size-4" aria-hidden />
                              </button>
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 px-2.5 py-2">
                          <span className="size-6 shrink-0 overflow-hidden rounded-full bg-field" style={m && !m.portraitUrl ? { background: skinTint(swatchOf(m)) } : undefined}>
                            {m?.portraitUrl && <Photo src={m.portraitUrl} alt="" />}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-xs font-semibold text-fg">{s.modelLabel}</span>
                            <span className="block truncate text-[11px] text-fg-3">
                              {s.poseLabel} · {s.backdropLabel}
                            </span>
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </Workspace>
      </div>

      <AvatarBuilder
        key={building ? "open" : "closed"}
        open={building}
        onClose={() => setBuilding(false)}
        options={options}
        bodies={bodies}
        cost={cost}
        canRender={available}
        saving={saving}
        error={buildError}
        onSave={save}
      />
    </>
  );
}

/** One numbered step of the shoot, in its own card: the number turns into a tick once it is done. */
const StepCard = forwardRef<HTMLElement, { n: number; title: string; meta?: string; done: boolean; children: ReactNode }>(function StepCard({ n, title, meta, done, children }, ref) {
  return (
    <section ref={ref} aria-label={`Step ${n}: ${title}`} className="scroll-mt-[calc(var(--app-header)+1rem)] rounded-2xl border border-edge bg-panel p-4">
      <header className="mb-4 flex items-center gap-2.5">
        <span
          aria-hidden
          className={cn("flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums", done ? "bg-pick text-ink-strong" : "border border-edge bg-field-hi text-fg")}
        >
          {done ? <Check className="size-3.5" strokeWidth={3} /> : n}
        </span>
        <h2 className="text-sm font-semibold text-fg">{title}</h2>
        {meta && <span className="min-w-0 truncate text-xs tabular-nums text-fg-3">{meta}</span>}
      </header>
      {children}
    </section>
  );
});

function ModelCard({
  model,
  swatch,
  ageLabel,
  on,
  order,
  rendering,
  canRender,
  cost,
  onToggle,
  onRender,
  onDelete,
}: {
  model: BrandAvatar;
  swatch: string;
  ageLabel: string;
  on: boolean;
  order: number;
  rendering: boolean;
  canRender: boolean;
  cost: number;
  onToggle: () => void;
  onRender: () => void;
  onDelete: () => void;
}) {
  const sample = isSampleId(model.id);
  return (
    <div className="group relative w-full">
      <button type="button" onClick={onToggle} aria-pressed={on} aria-label={`${on ? "Unpick" : "Pick"} ${model.name}`} className="block w-full text-left">
        <span className={cn("relative block aspect-3/4 overflow-hidden rounded-xl bg-field", pickRing(on))} style={model.portraitUrl ? undefined : { background: skinTint(swatch) }}>
          {model.portraitUrl ? (
            <Photo src={model.portraitUrl} alt="" className="object-top" />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center text-4xl font-semibold text-fg/25">{model.name.charAt(0)}</span>
          )}
          <span className={cn("absolute right-1.5 top-1.5 flex size-5 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums", on ? "bg-pick text-ink-strong" : "bg-black/55 text-snow")}>{on ? order + 1 : null}</span>
          {sample && <MediaBadge className="absolute bottom-1.5 left-1.5">Sample</MediaBadge>}
        </span>
        <span className="mt-1.5 block truncate text-xs font-semibold text-fg" title={model.name}>{model.name}</span>
        <span className="block truncate text-[11px] text-fg-3">
          {model.bodyLabel} · {ageLabel}
        </span>
      </button>
      {!sample && (
        <div className="absolute left-1.5 top-1.5 flex gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
          {!model.portraitUrl && canRender && (
            <button type="button" onClick={onRender} disabled={rendering} title={`Render portrait · ${cost} credits`} aria-label="Render portrait" className="flex size-8 items-center justify-center rounded-full bg-black/60 text-snow backdrop-blur-sm hover:bg-black/80 disabled:opacity-60">
              <RefreshCw className={cn("size-3.5", rendering && "animate-spin")} aria-hidden />
            </button>
          )}
          <button type="button" onClick={onDelete} aria-label={`Delete ${model.name}`} className="flex size-8 items-center justify-center rounded-full bg-black/60 text-snow backdrop-blur-sm hover:text-red-300">
            <Trash2 className="size-3.5" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}

/** The phone screen of a shoot: the picked models with the outfit pinned on, then what came back. */
function PhoneStage({
  brandName,
  chosen,
  outfit,
  batch,
  shooting,
  showing,
  setLine,
  swatchOf,
  onEmpty,
}: {
  brandName: string;
  chosen: BrandAvatar[];
  outfit: Outfit | null;
  batch: ModelShot[];
  shooting: { done: number; of: number } | null;
  showing: boolean;
  setLine: string;
  swatchOf: (m: BrandAvatar) => string;
  onEmpty: () => void;
}) {
  const items = showing
    ? Array.from({ length: shooting?.of ?? batch.length }, (_, i) => {
        const s = batch[i];
        return s ? { key: s.id, image: s.imageUrl, name: s.modelLabel, tint: undefined } : { key: `pending-${i}`, image: null, name: "", tint: undefined };
      })
    : chosen.map((m) => ({ key: m.id, image: m.portraitUrl, name: m.name, tint: skinTint(swatchOf(m)) }));

  if (!items.length) {
    return (
      <button type="button" onClick={onEmpty} className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-ink-strong px-8 text-center">
        <span className="flex size-16 items-center justify-center rounded-full border border-dashed border-white/40">
          <UserRound className="size-7 text-white/80" aria-hidden />
        </span>
        <span className="space-y-1.5">
          <span className="block text-sm font-semibold text-white">Your shoot shows here</span>
          <span className="block text-[11px] text-white/60">Pick up to four of your models, add an outfit, and shoot.</span>
        </span>
      </button>
    );
  }

  const one = items.length === 1;
  return (
    <div className="absolute inset-0 flex flex-col bg-ink-strong">
      <div className="flex shrink-0 items-center gap-2 px-4 pb-2.5 pt-[13%] text-white">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold">{brandName}</span>
          <span className="block text-[10px] text-white/60">{showing ? (one ? "New shoot" : "Fit check") : "On set · preview"}</span>
        </span>
        {outfit && (
          <span className="size-9 shrink-0 overflow-hidden rounded-lg ring-2 ring-white/80">
            <Photo src={outfit.image} alt={outfit.name} />
          </span>
        )}
      </div>
      <div className={cn("grid min-h-0 flex-1 gap-1.5 px-1.5", one ? "grid-cols-1" : "grid-cols-2 content-start")}>
        {items.map((it) => (
          <figure key={it.key} className={cn("relative overflow-hidden rounded-lg bg-white/5", one ? "h-full" : "aspect-3/4")} style={it.tint && !it.image ? { background: it.tint } : undefined}>
            {it.image ? (
              <Photo src={it.image} alt={it.name} className="reel-fade object-top" />
            ) : showing ? (
              <span className="absolute inset-0 flex flex-col items-center justify-center gap-2">
                <span className="size-8 animate-spin rounded-full border-2 border-white/25 border-t-white" />
                <span className="text-[10px] text-white/70">Shooting</span>
              </span>
            ) : (
              <span className="absolute inset-0 flex items-center justify-center text-6xl font-semibold text-white/25">{it.name.charAt(0)}</span>
            )}
            {it.name && <MediaBadge className="absolute bottom-2 left-2 max-w-[85%] truncate">{it.name}</MediaBadge>}
          </figure>
        ))}
      </div>
      <p className="shrink-0 truncate px-4 pb-[6%] pt-3 text-[11px] text-white/70">{setLine || "Pick a pose and backdrop"}</p>
    </div>
  );
}

/** A design that isn't made yet (upload), a catalog piece, or a sample design in development. */
function OutfitPicker({ outfit, onPick, onUpload }: { outfit: Outfit | null; onPick: (o: Outfit | null) => void; onUpload: (e: ChangeEvent<HTMLInputElement>) => void }) {
  const { products } = useReadyPanel();
  const picker = useGarmentPicker();
  const fileRef = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<"design" | "catalog">("design");

  return (
    <div className="space-y-4">
      {outfit && (
        <div className="flex items-center gap-3 rounded-xl border border-edge bg-field p-2 pr-3">
          <span className="size-14 shrink-0 overflow-hidden rounded-lg bg-field">
            <Photo src={outfit.image} alt="" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-fg">{outfit.name}</span>
            <span className="block text-[11px] text-fg-3">{outfit.garmentId ? "From your catalog" : outfit.sample ? "Sample design" : "Your design"}</span>
          </span>
          <button type="button" onClick={() => onPick(null)} aria-label="Clear outfit" className="flex size-8 items-center justify-center rounded-full text-fg-3 hover:bg-field-hi hover:text-fg">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}

      <Switcher
        label="Outfit from"
        value={tab}
        onChange={setTab}
        options={[
          { id: "design", label: "New design" },
          { id: "catalog", label: "Catalog" },
        ]}
      />

      {tab === "design" ? (
        <>
          <button type="button" onClick={() => fileRef.current?.click()} className="flex w-full items-center gap-3 rounded-xl border border-dashed border-edge bg-field px-4 py-3 text-left transition-colors hover:border-fg-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-field-hi text-fg">
              <Upload className="size-4" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-fg">Upload a design</span>
              <span className="block text-[11px] text-fg-3">Flat-lay, sample or sketch</span>
            </span>
          </button>
          <input ref={fileRef} type="file" accept="image/*" onChange={onUpload} className="hidden" />
          {SHOW_SAMPLES && (
            <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {DESIGNS.map((d) => (
                <li key={d.url}>
                  <button type="button" onClick={() => onPick({ image: d.url, name: d.name, sample: true })} title={d.name} aria-pressed={outfit?.image === d.url} className="block w-full">
                    <span className={cn("block aspect-square overflow-hidden rounded-lg bg-field transition", outfit?.image === d.url ? "ring-2 ring-pick" : "ring-1 ring-edge hover:ring-fg-3")}>
                      <Photo src={d.url} alt={d.name} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : products.length === 0 ? (
        <p className="py-3 text-center text-xs text-fg-3">No garments yet.</p>
      ) : (
        <>
          <GarmentSearch picker={picker} />
          <ul className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
            {picker.list.slice(0, 12).map((p) => (
              <li key={p.id}>
                <button type="button" onClick={() => onPick({ image: p.images?.[0] ?? "", name: p.title, garmentId: p.id })} title={p.title} aria-pressed={outfit?.garmentId === p.id} className="block w-full text-left">
                  <span className={cn("relative block aspect-3/4 overflow-hidden rounded-lg bg-field transition", pickRing(outfit?.garmentId === p.id))}>
                    {p.images?.[0] ? <Photo src={p.images[0]} alt="" className="object-top" /> : <Shirt className="absolute inset-0 m-auto size-5 text-fg-3" aria-hidden />}
                  </span>
                  <span className="mt-1 block truncate text-[11px] font-medium text-fg-2">{p.title}</span>
                  <span className="block text-[10px] tabular-nums text-fg-3">{formatRupee(p.price)}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
