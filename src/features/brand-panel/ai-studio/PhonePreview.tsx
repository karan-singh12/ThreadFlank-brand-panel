"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  BadgeCheck,
  BatteryFull,
  Bookmark,
  Camera,
  Heart,
  MessageCircle,
  MessageSquare,
  MoreHorizontal,
  MoreVertical,
  Music2,
  Pause,
  Play,
  Repeat2,
  Search,
  Send,
  Share2,
  Shirt,
  Signal,
  ThumbsDown,
  ThumbsUp,
  Wifi,
} from "lucide-react";
import { LogoMark } from "@/components/ui/LogoMark";
import { Photo } from "@/components/ui/Photo";
import { cn } from "@/lib/utils";

export type Platform = "instagram" | "threadflank" | "shorts";

/** How an outfit's photo moves while it is on screen: a stand-in for the camera move it is rendered with. */
export type Move = "drift" | "push" | "pull" | "rise" | "orbit";

/** One stretch of the reel: the brand's opening card, an outfit, or the closing card. */
export type Segment =
  | { kind: "intro"; sec: number }
  | { kind: "clip"; sec: number; image: string; label: string; caption: string; move?: Move }
  | { kind: "outro"; sec: number; line: string; site: string };

/** A request to jump the preview to `at` seconds. `n` changes every time, so the same spot can be asked for twice. */
export type Cue = { at: number; n: number };

type BrandMark = { name: string; logo?: string; handle: string; verified?: boolean };

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// The phone: a metal rim (2px), a slim black bezel (4px) and a 9:19.5 screen; 12px of frame in all, which
// .fit-phone allows for. Radii are percentages so it keeps a modern phone's shape at any size.
const SCREEN = "relative aspect-[9/19.5] overflow-hidden rounded-[12%/5.6%] bg-black";
const KEY = "absolute w-[3px] bg-[linear-gradient(90deg,#24262c,#6a6e7a_50%,#24262c)]";

/** The light on the opening and closing cards: the site's indigo from the top, its blue from a corner. */
function CardGlow() {
  return <span aria-hidden className="absolute inset-0 bg-[radial-gradient(120%_60%_at_50%_-8%,rgba(102,69,235,0.55),transparent_68%),radial-gradient(95%_55%_at_100%_100%,rgba(31,143,255,0.28),transparent_66%)]" />;
}

/** A small ThreadFlank badge, the same line the rendered video carries on these cards. */
function OnThreadFlank({ label, className }: { label: string; className?: string }) {
  return (
    <span className={cn("mt-1 inline-flex items-center gap-1.5 rounded-full bg-white/10 py-1 pl-1 pr-2.5 text-[10px] font-semibold text-white/90 ring-1 ring-white/15 backdrop-blur-sm", className)}>
      <LogoMark className="size-4" />
      {label}
    </span>
  );
}

/**
 * A real phone around any screen: titanium rim with side keys, a black bezel, the Dynamic Island,
 * a status bar, the home indicator and a faint glass sheen. Always dark, whatever the page theme.
 */
function PhoneFrame({ children, screenClassName }: { children: ReactNode; screenClassName?: string }) {
  return (
    <div className="fit-phone relative">
      {/* Side keys: action, volume up and down on the left; power on the right */}
      <span aria-hidden className={cn(KEY, "-left-[2px] top-[15%] h-[3.6%] rounded-l-[2px]")} />
      <span aria-hidden className={cn(KEY, "-left-[2px] top-[21.5%] h-[7%] rounded-l-[2px]")} />
      <span aria-hidden className={cn(KEY, "-left-[2px] top-[30%] h-[7%] rounded-l-[2px]")} />
      <span aria-hidden className={cn(KEY, "-right-[2px] top-[24%] h-[10.5%] rounded-r-[2px]")} />
      <div className="relative rounded-[14%/6.5%] bg-[linear-gradient(150deg,#686c78_0%,#24262c_22%,#45484f_48%,#17181c_74%,#5a5d67_100%)] p-[2px] shadow-[0_50px_90px_-40px_rgba(0,0,0,0.95),0_18px_36px_-18px_rgba(0,0,0,0.8)]">
        <div className="rounded-[13.2%/6.2%] bg-black p-[4px] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]">
          <div className={cn(SCREEN, screenClassName)}>
            {children}
            {/* Status bar either side of the island */}
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-40 flex h-[5.8%] items-center justify-between pl-[9%] pr-[7%] pt-[0.6%] text-[11px] font-semibold text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)]">
              <span className="tabular-nums tracking-tight">9:41</span>
              <span className="flex items-center gap-[3px]">
                <Signal className="size-3" strokeWidth={2.6} />
                <Wifi className="size-3" strokeWidth={2.6} />
                <BatteryFull className="size-[17px]" strokeWidth={1.8} />
              </span>
            </div>
            <span aria-hidden className="pointer-events-none absolute left-1/2 top-[1.7%] z-50 h-[3.5%] w-[31%] -translate-x-1/2 rounded-full bg-black shadow-[inset_0_0_0_1px_rgba(255,255,255,0.04)]" />
            <span aria-hidden className="pointer-events-none absolute bottom-[0.9%] left-1/2 z-40 h-[4px] w-[34%] -translate-x-1/2 rounded-full bg-white/85" />
            <span aria-hidden className="pointer-events-none absolute inset-0 z-30 bg-[linear-gradient(118deg,rgba(255,255,255,0.07)_0%,transparent_32%)]" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** The same phone around any screen, for previews that aren't a reel (a model shoot). */
export function PhoneShell({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div data-theme="dark" className={cn("flex min-h-0 flex-col items-center", className)}>
      <div className="fit-box flex min-h-0 w-full flex-1 items-center justify-center">
        <PhoneFrame>{children}</PhoneFrame>
      </div>
    </div>
  );
}

/**
 * The reel as it will look in someone's feed: a phone, the platform's own chrome, and the reel
 * playing inside it. Before a reel is rendered the "playback" is the outfit photos moving the way
 * their camera moves will, in order, with the brand's cards around them, timed exactly as the
 * finished film will be; once a reel is ready, its real video plays in the same frame.
 *
 * The phone fits the box it is given (any shape), so it can fill a pane without making it scroll.
 */
export function PhonePreview({
  segments,
  platform,
  brand,
  caption,
  videoUrl,
  overlay,
  empty,
  cue,
  onTick,
  paused,
  controls,
  cardColor,
  className,
}: {
  segments: Segment[];
  platform: Platform;
  brand: BrandMark;
  caption: string;
  /** A finished reel: played instead of the photo preview. */
  videoUrl?: string | null;
  /** Drawn over everything (rendering progress, a failure). */
  overlay?: ReactNode;
  /** Shown inside the screen when there is nothing to play yet. */
  empty?: ReactNode;
  cue?: Cue;
  /** Called on every frame of the photo preview, for a playhead elsewhere. */
  onTick?: (t: number, total: number) => void;
  /** Holds playback while the preview is out of sight. */
  paused?: boolean;
  /** Shown in the row under the phone, beside play / pause (the platform picker). */
  controls?: ReactNode;
  /** The style's card colour, as the server gives it ("0x0B0B1E"): behind the opening and closing cards. */
  cardColor?: string;
  className?: string;
}) {
  const card = cardColor ? cardColor.replace(/^0x/i, "#") : "#0b0b1e";
  const total = useMemo(() => segments.reduce((n, s) => n + s.sec, 0), [segments]);
  const signature = useMemo(() => segments.map((s) => `${s.kind}:${s.sec}:${s.kind === "clip" ? `${s.image}:${s.move ?? ""}` : ""}`).join("|"), [segments]);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [seen, setSeen] = useState(signature);
  const [cued, setCued] = useState(cue?.n ?? 0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const timeRef = useRef(0);
  const tickRef = useRef(onTick);

  // A new line-up starts from the top; a cue jumps to its spot (both adjusted during render).
  if (seen !== signature) {
    setSeen(signature);
    setT(0);
  }
  if (cue && cue.n !== cued) {
    setCued(cue.n);
    setT(Math.min(Math.max(0, cue.at), Math.max(0, total - 0.05)));
  }

  // Layout effects, so a jump (a cue, a new line-up) is in the clock before the next frame reads it.
  useLayoutEffect(() => {
    tickRef.current = onTick;
  }, [onTick]);
  useLayoutEffect(() => {
    timeRef.current = t;
    tickRef.current?.(t, total);
  }, [t, total]);

  const running = playing && !paused;
  useEffect(() => {
    if (!running || videoUrl || total <= 0) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      timeRef.current = (timeRef.current + dt) % total;
      setT(timeRef.current);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [running, videoUrl, total]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (running) v.play().catch(() => setPlaying(false));
    else v.pause();
  }, [running, videoUrl]);

  // Which stretch is on screen, and how far into it.
  let at = 0;
  let index = 0;
  for (let i = 0; i < segments.length; i += 1) {
    if (t < at + segments[i].sec) {
      index = i;
      break;
    }
    at += segments[i].sec;
    index = i;
  }
  const seg = segments[index];
  const into = Math.min(1, Math.max(0, (t - at) / (seg?.sec || 1)));
  const hasContent = Boolean(videoUrl) || segments.some((s) => s.kind === "clip");

  return (
    // A real phone screen: it stays dark in the light theme.
    <div data-theme="dark" className={cn("flex min-h-0 flex-col items-center gap-3", className)}>
      <div className="fit-box flex min-h-0 w-full flex-1 items-center justify-center">
        <PhoneFrame screenClassName={cn(!running && "reel-paused")}>
            {videoUrl ? (
              <video ref={videoRef} key={videoUrl} src={videoUrl} autoPlay loop muted playsInline className="absolute inset-0 size-full object-cover" />
            ) : !hasContent ? (
              <div className="absolute inset-0">{empty}</div>
            ) : seg?.kind === "clip" ? (
              <div key={`${index}-${seg.image}`} className="reel-fade absolute inset-0 overflow-hidden">
                <div className="reel-drift absolute inset-0" data-move={seg.move} style={{ ["--reel-sec" as string]: `${seg.sec + 0.6}s` }}>
                  <Photo src={seg.image} alt="" className="object-top" />
                </div>
                <div className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-black/85 via-black/30 to-transparent" />
                {/* The lower-third the stitch burns in. */}
                <div className="reel-rise absolute bottom-[24%] left-[6%] right-[20%] space-y-1">
                  {seg.label && <p className="w-fit max-w-full truncate rounded-md bg-black/45 px-2 py-1 text-[13px] font-semibold leading-tight text-white">{seg.label}</p>}
                  {seg.caption && <p className="w-fit max-w-full truncate rounded-md bg-black/45 px-2 py-0.5 text-[11px] text-white/85">{seg.caption}</p>}
                </div>
              </div>
            ) : seg?.kind === "intro" ? (
              <div key={`intro-${index}`} className="reel-fade absolute inset-0 grid place-items-center px-6 text-center" style={{ backgroundColor: card }}>
                <CardGlow />
                <div className="reel-rise relative flex flex-col items-center gap-3 pb-[12%]">
                  <span className="block size-16 overflow-hidden rounded-[22px] shadow-[0_14px_34px_-12px_rgba(0,0,0,0.7)] ring-1 ring-white/25">
                    {brand.logo ? <Photo src={brand.logo} alt="" /> : <span className="grid size-full place-items-center bg-snow text-2xl font-semibold text-onyx">{brand.name.charAt(0)}</span>}
                  </span>
                  <p className="text-xl font-semibold tracking-tight text-white">{brand.name}</p>
                  <p className="text-[11px] text-white/75">Try it on before you buy</p>
                  <OnThreadFlank label="on ThreadFlank" />
                </div>
              </div>
            ) : seg?.kind === "outro" ? (
              <div key={`outro-${index}`} className="reel-fade absolute inset-0 grid place-items-center px-6 text-center" style={{ backgroundColor: card }}>
                <CardGlow />
                <div className="reel-rise relative flex flex-col items-center gap-2 pb-[12%]">
                  <p className="text-lg font-semibold leading-snug tracking-tight text-white">{seg.line}</p>
                  <p className="text-xs text-white/75">{seg.site}</p>
                  <OnThreadFlank label="Available on ThreadFlank" className="mt-2" />
                </div>
              </div>
            ) : null}

            {/* Progress along the bottom edge, one bar per stretch */}
            {hasContent && !videoUrl && (
              <div className="absolute inset-x-3 bottom-[2.6%] z-30 flex gap-1">
                {segments.map((s, i) => (
                  <span key={i} className="h-[3px] overflow-hidden rounded-full bg-white/25" style={{ flex: s.sec }}>
                    <span className="block h-full rounded-full bg-white" style={{ width: `${i < index ? 100 : i === index ? into * 100 : 0}%` }} />
                  </span>
                ))}
              </div>
            )}

            {hasContent && <PlatformChrome platform={platform} brand={brand} caption={caption} />}

            {overlay && <div className="absolute inset-0 z-30">{overlay}</div>}
        </PhoneFrame>
      </div>

      {/* One row under the phone: play / pause and the time, then the extra controls */}
      {((hasContent && !overlay) || controls) && (
        <div className="flex h-9 w-full shrink-0 items-center justify-center gap-2.5">
          {hasContent && !overlay && (
            <>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                aria-label={running ? "Pause preview" : "Play preview"}
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-ink-strong transition-colors hover:bg-white/85"
              >
                {running ? <Pause className="size-4" aria-hidden /> : <Play className="size-4 fill-current" aria-hidden />}
              </button>
              {!videoUrl && (
                <span className="whitespace-nowrap font-mono text-[11px] tabular-nums text-subtle">
                  {clock(t)} <span className="text-dim">/ {clock(total)}</span>
                </span>
              )}
            </>
          )}
          {controls && <div className={cn("shrink-0", hasContent && !overlay && "ml-auto")}>{controls}</div>}
        </div>
      )}
    </div>
  );
}

/** The buttons and text each platform lays over a reel, so the brand sees what covers what. */
function PlatformChrome({ platform, brand, caption }: { platform: Platform; brand: BrandMark; caption: string }) {
  const avatar = (
    <span className="block size-7 shrink-0 overflow-hidden rounded-full ring-1 ring-white/40">
      {brand.logo ? <Photo src={brand.logo} alt="" /> : <span className="grid size-full place-items-center bg-white text-xs font-semibold text-ink-strong">{brand.name.charAt(0)}</span>}
    </span>
  );
  const rail = (items: { icon: ReactNode; label?: string }[]) => (
    <div className="absolute bottom-[14%] right-2 z-20 flex flex-col items-center gap-3.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">
      {items.map((it, i) => (
        <span key={i} className="flex flex-col items-center gap-0.5">
          {it.icon}
          {it.label && <span className="text-[10px] font-medium">{it.label}</span>}
        </span>
      ))}
    </div>
  );
  const text = caption.trim();

  if (platform === "instagram") {
    return (
      <div aria-hidden className="pointer-events-none absolute inset-0 z-20">
        <div className="absolute inset-x-4 top-[7.5%] flex items-center justify-between text-white drop-shadow">
          <span className="text-[15px] font-semibold">Reels</span>
          <Camera className="size-5" />
        </div>
        {rail([
          { icon: <Heart className="size-[22px]" />, label: "12.4K" },
          { icon: <MessageCircle className="size-[22px] -scale-x-100" />, label: "318" },
          { icon: <Send className="size-[22px]" />, label: "1.2K" },
          { icon: <MoreHorizontal className="size-5" /> },
          {
            icon: (
              <span className="block size-6 overflow-hidden rounded-md ring-2 ring-white">
                {brand.logo ? <Photo src={brand.logo} alt="" /> : <span className="block size-full bg-white" />}
              </span>
            ),
          },
        ])}
        <div className="absolute bottom-4 left-3 right-12 space-y-1.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]">
          <div className="flex items-center gap-2">
            {avatar}
            <span className="truncate text-[12px] font-semibold">{brand.handle}</span>
            <span className="shrink-0 rounded-md border border-white/70 px-1.5 py-0.5 text-[10px] font-semibold">Follow</span>
          </div>
          {text && <p className="line-clamp-2 text-[11px] leading-snug">{text}</p>}
          <p className="flex items-center gap-1.5 truncate text-[10px] text-white/90">
            <Music2 className="size-3 shrink-0" /> {brand.name} · Original audio
          </p>
        </div>
      </div>
    );
  }

  if (platform === "shorts") {
    return (
      <div aria-hidden className="pointer-events-none absolute inset-0 z-20">
        <div className="absolute right-4 top-[7.5%] flex items-center gap-4 text-white drop-shadow">
          <Search className="size-5" />
          <MoreVertical className="size-5" />
        </div>
        {rail([
          { icon: <ThumbsUp className="size-[22px]" />, label: "8.1K" },
          { icon: <ThumbsDown className="size-[22px]" />, label: "Dislike" },
          { icon: <MessageSquare className="size-[22px]" />, label: "214" },
          { icon: <Share2 className="size-[22px]" />, label: "Share" },
          { icon: <Repeat2 className="size-[22px]" />, label: "Remix" },
        ])}
        <div className="absolute bottom-4 left-3 right-12 space-y-1.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]">
          <div className="flex items-center gap-2">
            {avatar}
            <span className="truncate text-[12px] font-medium">{brand.handle}</span>
            <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-black">Subscribe</span>
          </div>
          {text && <p className="line-clamp-2 text-[11px] leading-snug">{text}</p>}
        </div>
      </div>
    );
  }

  // ThreadFlank: the shopper app's own feed, where every look can be tried on.
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-20">
      <div className="absolute inset-x-0 top-[7.5%] flex justify-center gap-4 text-[12px] text-white drop-shadow">
        <span className="text-white/60">Following</span>
        <span className="font-semibold underline decoration-2 underline-offset-[6px]">For you</span>
      </div>
      {rail([
        {
          icon: (
            <span className="flex size-10 items-center justify-center rounded-full bg-white text-ink-strong ring-2 ring-white/30">
              <Shirt className="size-[18px]" />
            </span>
          ),
          label: "Try on",
        },
        { icon: <Heart className="size-[22px]" />, label: "2.3K" },
        { icon: <Bookmark className="size-[22px]" />, label: "Save" },
        { icon: <Share2 className="size-[22px]" />, label: "Share" },
      ])}
      <div className="absolute bottom-4 left-3 right-14 space-y-1.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]">
        <div className="flex items-center gap-2">
          {avatar}
          <span className="truncate text-[12px] font-semibold">{brand.name}</span>
          {brand.verified && <BadgeCheck className="size-4 shrink-0 text-white" />}
        </div>
        {text && <p className="line-clamp-2 text-[11px] leading-snug">{text}</p>}
        <span className="inline-flex rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-[#0b0b1e]">Shop the look</span>
      </div>
    </div>
  );
}
