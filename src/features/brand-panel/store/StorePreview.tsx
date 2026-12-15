"use client";

import { CalendarClock, EyeOff, Shirt } from "lucide-react";
import { Photo } from "@/components/ui/Photo";
import { BrandAvatar } from "../BrandAvatar";
import { cn, formatDate, formatRupee } from "@/lib/utils";
import type { BrandProfile, PublicPiece, ResolvedSection, StorePreviewData } from "../types";

/**
 * The store as shoppers will see it, from the same data the shopper app gets. It's a close
 * likeness rather than the app itself: layout and content match, small styling may differ.
 * Hidden and empty sections are shown to the brand, labelled, so nothing disappears unexplained.
 */
export function StorePreview({ brand, data, device }: { brand: BrandProfile; data: StorePreviewData | null; device: "phone" | "desktop" }) {
  const accent = brand.themeAccent || "#6645eb";
  const phone = device === "phone";
  return (
    // The shopper app is dark-only, so its preview stays dark in the light theme.
    <div data-theme="dark" className={cn("mx-auto overflow-hidden rounded-[28px] border border-white/10 bg-[#05061a] shadow-2xl", phone ? "w-full max-w-[390px]" : "w-full")} style={{ ["--brand" as string]: accent }}>
      <div className={cn("overflow-y-auto", phone ? "h-[680px]" : "h-[620px]")}>
        <header className="relative">
          <div className={cn("relative w-full overflow-hidden bg-black/50", phone ? "aspect-[4/3]" : "aspect-[16/6]")}>
            {data?.coverVideo ? (
              <video src={data.coverVideo} autoPlay muted loop playsInline className="size-full object-cover" />
            ) : brand.banner ? (
              <Photo src={brand.banner} alt="" className="object-cover" />
            ) : (
              <span className="absolute inset-0" style={{ background: `linear-gradient(135deg, ${accent}55, #05061a)` }} />
            )}
            <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#05061a] via-transparent to-transparent" />
          </div>
          <div className="relative -mt-10 flex items-end gap-3 px-4">
            <BrandAvatar name={brand.name} src={brand.logo} className="size-16 ring-4 ring-[#05061a]" />
            <div className="min-w-0 pb-1">
              <p className="truncate text-lg font-semibold text-white">{brand.name}</p>
              {brand.verified && <p className="text-[11px] text-emerald-300">Verified brand</p>}
            </div>
          </div>
          {brand.announcementText && (
            <p className="mx-4 mt-3 rounded-xl px-3 py-2 text-center text-xs font-medium text-white" style={{ background: accent }}>
              {brand.announcementText}
            </p>
          )}
        </header>

        <div className="space-y-6 px-4 py-5">
          {!data ? (
            <div className="space-y-3">
              {[0, 1].map((i) => (
                <div key={i} className="shimmer h-40 rounded-2xl" />
              ))}
            </div>
          ) : data.sections.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted">No sections yet. Shoppers will see your full catalog below the header.</p>
          ) : (
            data.sections.map((s) => <PreviewSection key={s.id} section={s} phone={phone} />)
          )}
          <p className="border-t border-white/5 pt-4 text-center text-[11px] text-muted">Below this, shoppers can browse and filter your whole catalog.</p>
        </div>
      </div>
    </div>
  );
}

function PreviewSection({ section, phone }: { section: ResolvedSection; phone: boolean }) {
  return (
    <section className={cn(section.hidden && "opacity-50")}>
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-white">{section.title}</h3>
        {section.hidden ? (
          <span className="inline-flex items-center gap-1 text-[10px] text-muted">
            <EyeOff className="size-3" aria-hidden /> Hidden
          </span>
        ) : section.empty ? (
          <span className="text-[10px] text-gold">Nothing to show yet: shoppers won’t see this</span>
        ) : null}
      </div>
      {section.products && section.products.length > 0 && (
        <ul className={cn("grid gap-2.5", phone ? "grid-cols-2" : "grid-cols-4")}>
          {section.products.slice(0, phone ? 4 : 8).map((p) => (
            <PieceTile key={p.id} piece={p} />
          ))}
        </ul>
      )}
      {section.drops && section.drops.length > 0 && (
        <ul className="space-y-2">
          {section.drops.slice(0, 3).map((d) => (
            <li key={d.id} className="flex items-center gap-3 rounded-xl border border-white/10 p-2.5">
              <span className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-white/5">{d.bannerUrl ? <Photo src={d.bannerUrl} alt="" /> : <CalendarClock className="absolute inset-0 m-auto size-5 text-muted" aria-hidden />}</span>
              <span className="min-w-0">
                <span className="block truncate text-sm text-white">{d.title}</span>
                <span className="block text-[11px] text-muted">
                  {d.status === "scheduled" ? `Launches ${formatDate(d.launchDate)}` : "Just launched"} · {d.waitlistCount} waiting
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      {section.videos && section.videos.length > 0 && (
        <ul className="no-scrollbar flex gap-2.5 overflow-x-auto">
          {section.videos.map((v) => (
            <li key={v.id} className="w-28 shrink-0 overflow-hidden rounded-xl bg-black/50">
              <video src={v.url} poster={v.poster} muted playsInline loop autoPlay className="aspect-[9/16] w-full object-cover" />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PieceTile({ piece }: { piece: PublicPiece }) {
  const low = piece.stockState === "low";
  const out = piece.stockState === "out";
  return (
    <li className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#0b0d22]">
      <span className="relative block aspect-[3/4] bg-black/50">
        {piece.images[0] ? <Photo src={piece.images[0]} alt="" className="object-top" /> : <Shirt className="absolute inset-0 m-auto size-6 text-muted" aria-hidden />}
        {(low || out) && <span className="absolute left-1.5 top-1.5 rounded-md bg-black/75 px-1.5 py-0.5 text-[9px] text-gold">{out ? "Out of stock" : `Only ${piece.stockLeft ?? "a few"} left`}</span>}
      </span>
      <span className="block p-2">
        <span className="block truncate text-[11px] text-white">{piece.title}</span>
        <span className="block text-[11px] font-semibold text-white">{formatRupee(piece.price)}</span>
      </span>
    </li>
  );
}
