"use client";

import { useState } from "react";
import { Plus, Trash2, Wand2 } from "lucide-react";
import { ActionButton } from "@/components/ui/Controls";
import { cn } from "@/lib/utils";
import type { Variant } from "../types";
import { splitList } from "./schema";
import { cellClass, fieldClass } from "./styles";
import { LOW_STOCK_AT } from "./constants";

export const MAX_VARIANTS = 100;

const key = (v: Pick<Variant, "size" | "color">) => `${v.size.trim().toLowerCase()}|${v.color.trim().toLowerCase()}`;

/**
 * Builds every size × colour combination, keeping the stock (and price, SKU, colour code) of any
 * row that already existed, so regenerating after adding a size doesn't wipe what was typed.
 */
export function combine(sizes: string[], colors: string[], existing: Variant[]): Variant[] {
  const old = new Map(existing.map((v) => [key(v), v]));
  const s = sizes.length ? sizes : [""];
  const c = colors.length ? colors : [""];
  const out: Variant[] = [];
  for (const size of s) {
    for (const color of c) {
      if (!size && !color) continue;
      out.push(old.get(key({ size, color })) ?? { size, color, stock: 0 });
    }
  }
  return out.slice(0, MAX_VARIANTS);
}

/** The variant table's own check, run before saving, so the brand sees the problem next to the row. */
export function variantProblem(rows: Variant[]): string | null {
  const seen = new Map<string, number>();
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!r.size.trim() && !r.color.trim()) return `Row ${i + 1} needs a size, a colour, or both.`;
    if (!Number.isInteger(r.stock) || r.stock < 0) return `Row ${i + 1}: stock must be a whole number, 0 or more.`;
    const k = key(r);
    if (seen.has(k)) return `Row ${i + 1} repeats row ${seen.get(k)! + 1}.`;
    seen.set(k, i);
  }
  return null;
}

/**
 * Sizes and colours, each with its own stock. When a piece has rows here, its overall stock, sizes
 * and colours are worked out from them on save, so the brand keeps one source of truth.
 */
export function VariantsEditor({ value, onChange, price }: { value: Variant[]; onChange: (v: Variant[]) => void; price: number }) {
  const [sizes, setSizes] = useState(() => [...new Set(value.map((v) => v.size).filter(Boolean))].join(", "));
  const [colors, setColors] = useState(() => [...new Set(value.map((v) => v.color).filter(Boolean))].join(", "));
  const total = value.reduce((n, v) => n + (Number.isFinite(v.stock) ? v.stock : 0), 0);
  const set = (i: number, patch: Partial<Variant>) => onChange(value.map((v, j) => (j === i ? { ...v, ...patch } : v)));
  const planned = Math.max(splitList(sizes).length, 1) * Math.max(splitList(colors).length, 1);

  return (
    <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.02] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-medium text-white">Sizes and colours</p>
        <p className="text-xs tabular-nums text-muted">
          {value.length} {value.length === 1 ? "row" : "rows"} · {total.toLocaleString("en-IN")} in stock
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label className="flex flex-col gap-1.5">
          <span className="text-[11px] uppercase tracking-[0.08em] text-muted">Sizes</span>
          <input value={sizes} onChange={(e) => setSizes(e.target.value)} placeholder="S, M, L, XL" className={fieldClass} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[11px] uppercase tracking-[0.08em] text-muted">Colours</span>
          <input value={colors} onChange={(e) => setColors(e.target.value)} placeholder="Emerald, Ruby" className={fieldClass} />
        </label>
        <ActionButton
          variant="ghost"
          disabled={!splitList(sizes).length && !splitList(colors).length}
          onClick={() => onChange(combine(splitList(sizes), splitList(colors), value))}
          title="Makes one row for every size and colour, keeping the stock you already typed"
        >
          <Wand2 className="size-4" aria-hidden />
          Make {Math.min(planned, MAX_VARIANTS)} rows
        </ActionButton>
      </div>

      {value.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] border-separate border-spacing-y-1.5 text-left">
            <thead>
              <tr className="text-[11px] uppercase tracking-[0.08em] text-muted">
                <th className="px-1 font-medium">Size</th>
                <th className="px-1 font-medium">Colour</th>
                <th className="w-24 px-1 font-medium">Stock</th>
                <th className="w-28 px-1 font-medium">Price (₹)</th>
                <th className="w-10 px-1">
                  <span className="sr-only">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {value.map((v, i) => {
                const low = v.stock > 0 && v.stock <= LOW_STOCK_AT;
                return (
                  <tr key={i}>
                    <td className="px-1">
                      <input aria-label={`Size, row ${i + 1}`} value={v.size} maxLength={40} onChange={(e) => set(i, { size: e.target.value })} className={cellClass} />
                    </td>
                    <td className="px-1">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="color"
                          aria-label={`Colour swatch, row ${i + 1}`}
                          value={v.colorHex ?? "#888888"}
                          onChange={(e) => set(i, { colorHex: e.target.value.toUpperCase() })}
                          className="size-9 shrink-0 cursor-pointer rounded-lg border border-white/10 bg-transparent p-1"
                        />
                        <input aria-label={`Colour, row ${i + 1}`} value={v.color} maxLength={40} onChange={(e) => set(i, { color: e.target.value })} className={cellClass} />
                      </div>
                    </td>
                    <td className="px-1">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        aria-label={`Stock, row ${i + 1}`}
                        value={Number.isFinite(v.stock) ? v.stock : ""}
                        onChange={(e) => set(i, { stock: e.target.value === "" ? 0 : Math.max(0, Math.floor(Number(e.target.value))) })}
                        className={cn(cellClass, "tabular-nums", v.stock === 0 && "text-red-300", low && "text-[#f6c453]")}
                      />
                    </td>
                    <td className="px-1">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        aria-label={`Price, row ${i + 1}`}
                        placeholder={price > 0 ? String(price) : "Same"}
                        value={v.price ?? ""}
                        onChange={(e) => set(i, { price: e.target.value === "" ? undefined : Number(e.target.value) })}
                        className={cn(cellClass, "tabular-nums")}
                      />
                    </td>
                    <td className="px-1">
                      <button
                        type="button"
                        aria-label={`Remove row ${i + 1}`}
                        onClick={() => onChange(value.filter((_, j) => j !== i))}
                        className="flex size-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-red-500/10 hover:text-red-300"
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          disabled={value.length >= MAX_VARIANTS}
          onClick={() => onChange([...value, { size: "", color: "", stock: 0 }])}
          className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs text-accent-bright transition-colors hover:text-white disabled:opacity-40"
        >
          <Plus className="size-3.5" aria-hidden /> Add a row
        </button>
        <p className="text-[11px] text-muted">Leave the price empty to use the piece price. Rows with 1–{LOW_STOCK_AT} left show shoppers “Only a few left”.</p>
      </div>
    </div>
  );
}
