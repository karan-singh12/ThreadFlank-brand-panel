"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Pin, Search, Shirt, X } from "lucide-react";
import { Photo } from "@/components/ui/Photo";
import { useAuth } from "@/features/auth/AuthProvider";
import { cn, formatRupee } from "@/lib/utils";
import { brandApi } from "../api";
import { useBrandPanel } from "../BrandPanelProvider";
import type { ProductItem } from "../types";
import { fieldClass } from "../catalog/styles";
import { MAX_PINNED, moveItem } from "./sections";

/**
 * Pieces pinned to the top of the store, in order. Search covers the whole catalog on the server;
 * a pinned piece that isn't in the panel's first 100 is looked up by id.
 */
export function PinnedPicker({ value, onChange, max = MAX_PINNED, emptyText = "Nothing pinned. Pinned pieces open your store, above every section." }: { value: string[]; onChange: (ids: string[]) => void; max?: number; emptyText?: string }) {
  const { token } = useAuth();
  const { products } = useBrandPanel();
  const [known, setKnown] = useState<Record<string, ProductItem>>({});
  /** Pinned ids that no longer exist (the piece was deleted). Shown so the brand can unpin them. */
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [results, setResults] = useState<ProductItem[]>([]);
  const [searching, setSearching] = useState(false);

  const byId = useMemo(() => {
    const m: Record<string, ProductItem> = { ...known };
    for (const p of products) m[p.id] = p;
    for (const p of results) m[p.id] = p;
    return m;
  }, [known, products, results]);

  // Pinned pieces we haven't seen yet (older than the first 100) are fetched once each.
  useEffect(() => {
    if (!token) return;
    const missing = value.filter((id) => !byId[id] && !gone.has(id));
    if (missing.length === 0) return;
    const controller = new AbortController();
    Promise.all(missing.map((id) => brandApi.garment(token, id, controller.signal).catch(() => null))).then((rows) => {
      if (controller.signal.aborted) return;
      setKnown((k) => ({ ...k, ...Object.fromEntries(rows.filter((r): r is ProductItem => Boolean(r)).map((r) => [r.id, r])) }));
      const lost = missing.filter((_, i) => !rows[i]);
      if (lost.length) setGone((g) => new Set([...g, ...lost]));
    });
    return () => controller.abort();
  }, [token, value, byId, gone]);

  useEffect(() => {
    if (!token) return;
    const term = q.trim();
    // An empty search shows no results (see the render), so older results can simply stay in state.
    if (!term) return;
    const controller = new AbortController();
    const t = setTimeout(() => {
      setSearching(true);
      brandApi
        .catalogPage(token, { q: term, status: "PUBLISHED" }, { limit: 12, signal: controller.signal })
        .then((page) => setResults(page.items))
        .catch(() => undefined)
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 300);
    return () => {
      clearTimeout(t);
      controller.abort();
    };
  }, [token, q]);

  const full = value.length >= max;
  const pick = (id: string) => !value.includes(id) && !full && onChange([...value, id]);

  return (
    <div className="space-y-3">
      {value.length > 0 ? (
        <ol className="space-y-1.5">
          {value.map((id, i) => {
            const p = byId[id];
            return (
              <li key={id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-2">
                <span className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-white/[0.05]">
                  {p?.images[0] ? <Photo src={p.images[0]} alt="" className="object-top" /> : <Shirt className="absolute inset-0 m-auto size-5 text-muted" aria-hidden />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-white">{p?.title ?? (gone.has(id) ? "This piece was deleted" : "Loading…")}</span>
                  {p && (
                    <span className="block text-xs text-muted">
                      {formatRupee(p.price)}
                      {p.status !== "PUBLISHED" && <span className="text-[#f6c453]"> · Draft: hidden from shoppers</span>}
                    </span>
                  )}
                </span>
                <button type="button" aria-label={`Move ${p?.title ?? "piece"} up`} disabled={i === 0} onClick={() => onChange(moveItem(value, i, i - 1))} className="flex size-8 items-center justify-center rounded-lg text-muted hover:text-white disabled:opacity-30">
                  <ArrowUp className="size-4" />
                </button>
                <button type="button" aria-label={`Move ${p?.title ?? "piece"} down`} disabled={i === value.length - 1} onClick={() => onChange(moveItem(value, i, i + 1))} className="flex size-8 items-center justify-center rounded-lg text-muted hover:text-white disabled:opacity-30">
                  <ArrowDown className="size-4" />
                </button>
                <button type="button" aria-label={`Unpin ${p?.title ?? "piece"}`} onClick={() => onChange(value.filter((v) => v !== id))} className="flex size-8 items-center justify-center rounded-lg text-muted hover:text-red-300">
                  <X className="size-4" />
                </button>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="text-xs text-muted">{emptyText}</p>
      )}

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={full ? `${max} picked, remove one to add another` : "Search your live pieces"} disabled={full} aria-label="Search pieces to pin" className={cn(fieldClass, "pl-10")} />
      </div>
      {q.trim() && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {results.map((p) => {
            const on = value.includes(p.id);
            return (
              <li key={p.id}>
                <button type="button" disabled={on || full} onClick={() => pick(p.id)} className="group block w-full text-left disabled:cursor-default" aria-label={on ? `${p.title} is pinned` : `Pin ${p.title}`}>
                  <span className={cn("relative block aspect-[3/4] overflow-hidden rounded-xl bg-white/[0.04] ring-1", on ? "ring-2 ring-accent-bright" : "ring-white/10 group-hover:ring-white/30")}>
                    {p.images[0] ? <Photo src={p.images[0]} alt="" className="object-top" /> : <Shirt className="absolute inset-0 m-auto size-5 text-muted" aria-hidden />}
                    <span className={cn("absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full", on ? "bg-accent text-white" : "bg-canvas/80 text-white opacity-0 group-hover:opacity-100")}>
                      <Pin className="size-3.5" aria-hidden />
                    </span>
                  </span>
                  <span className="mt-1 block truncate text-xs text-subtle">{p.title}</span>
                </button>
              </li>
            );
          })}
          {!searching && results.length === 0 && <li className="col-span-full text-xs text-muted">No live pieces match.</li>}
        </ul>
      )}
    </div>
  );
}
