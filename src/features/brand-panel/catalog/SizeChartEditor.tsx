"use client";

import { Minus, Plus, Ruler, Trash2 } from "lucide-react";
import { Segmented } from "@/components/ui/Controls";
import { cn } from "@/lib/utils";
import type { SizeChart } from "../types";
import { cellClass } from "./styles";

const MAX_COLUMNS = 8;
const MAX_ROWS = 20;

const LETTER = ["XS", "S", "M", "L", "XL", "XXL"];

/** Starting points. Only the sizes are filled in: measurements are the brand's own, never guessed. */
export const SIZE_CHART_TEMPLATES: { id: string; label: string; chart: SizeChart }[] = [
  { id: "kurta-w", label: "Kurta & kurti", chart: { unit: "in", columns: ["Size", "Bust", "Waist", "Hip", "Length"], rows: LETTER.map((s) => [s, "", "", "", ""]) } },
  { id: "lehenga", label: "Lehenga & skirt", chart: { unit: "in", columns: ["Size", "Waist", "Hip", "Length"], rows: LETTER.map((s) => [s, "", "", ""]) } },
  { id: "blouse", label: "Blouse", chart: { unit: "in", columns: ["Size", "Bust", "Under bust", "Shoulder", "Sleeve"], rows: LETTER.map((s) => [s, "", "", "", ""]) } },
  { id: "kurta-m", label: "Men's kurta & sherwani", chart: { unit: "in", columns: ["Size", "Chest", "Waist", "Shoulder", "Length"], rows: ["S", "M", "L", "XL", "XXL"].map((s) => [s, "", "", "", ""]) } },
  { id: "footwear", label: "Footwear", chart: { unit: "cm", columns: ["Size (IN/UK)", "EU", "Foot length"], rows: ["4", "5", "6", "7", "8", "9", "10"].map((s) => [s, "", ""]) } },
  { id: "blank", label: "Start blank", chart: { unit: "in", columns: ["Size", "Measurement"], rows: [["", ""]] } },
];

/** Same rules as the server, so problems show up while editing rather than on save. */
export function sizeChartProblem(chart: SizeChart | null): string | null {
  if (!chart) return null;
  if (chart.columns.some((c) => !c.trim())) return "Every size chart column needs a name.";
  const seen = new Set<string>();
  for (let i = 0; i < chart.rows.length; i++) {
    const size = chart.rows[i][0]?.trim() ?? "";
    if (!size) return `Row ${i + 1} of the size chart needs a size.`;
    if (seen.has(size.toLowerCase())) return `Size ${size} is in the size chart twice.`;
    seen.add(size.toLowerCase());
  }
  return null;
}

export function SizeChartEditor({ value, onChange }: { value: SizeChart | null; onChange: (c: SizeChart | null) => void }) {
  if (!value) {
    return (
      <div className="rounded-2xl border border-dashed border-white/15 p-4">
        <p className="flex items-center gap-2 text-sm text-white">
          <Ruler className="size-4 text-accent-bright" aria-hidden /> Add a size chart
        </p>
        <p className="mt-1 text-xs text-muted">Shoppers see it next to the sizes. Start from a template and fill in your measurements.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {SIZE_CHART_TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChange(structuredClone(t.chart))}
              className="h-9 rounded-full border border-white/12 px-4 text-sm text-subtle transition-colors hover:border-white/25 hover:text-white"
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
    );
  }

  const chart = value;
  const setCell = (r: number, c: number, v: string) => onChange({ ...chart, rows: chart.rows.map((row, i) => (i === r ? row.map((cell, j) => (j === c ? v : cell)) : row)) });
  const setColumn = (c: number, v: string) => onChange({ ...chart, columns: chart.columns.map((col, j) => (j === c ? v : col)) });
  const addColumn = () => onChange({ ...chart, columns: [...chart.columns, ""], rows: chart.rows.map((r) => [...r, ""]) });
  const removeColumn = (c: number) => onChange({ ...chart, columns: chart.columns.filter((_, j) => j !== c), rows: chart.rows.map((r) => r.filter((_, j) => j !== c)) });
  const addRow = () => onChange({ ...chart, rows: [...chart.rows, chart.columns.map(() => "")] });
  const removeRow = (r: number) => onChange({ ...chart, rows: chart.rows.filter((_, i) => i !== r) });

  return (
    <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.02] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm font-medium text-white">
          <Ruler className="size-4 text-accent-bright" aria-hidden /> Size chart
        </p>
        <div className="flex items-center gap-2">
          <Segmented
            label="Size chart unit"
            value={chart.unit}
            onChange={(unit) => onChange({ ...chart, unit })}
            options={[
              { id: "in", label: "Inches" },
              { id: "cm", label: "cm" },
            ]}
          />
          <button type="button" onClick={() => onChange(null)} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs text-muted transition-colors hover:text-red-300">
            <Trash2 className="size-3.5" aria-hidden /> Remove
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] border-separate border-spacing-1 text-left">
          <thead>
            <tr>
              {chart.columns.map((col, c) => (
                <th key={c} className="align-bottom">
                  <div className="flex items-center gap-1">
                    <input aria-label={`Column ${c + 1} name`} value={col} maxLength={24} onChange={(e) => setColumn(c, e.target.value)} className={cn(cellClass, "font-medium uppercase tracking-[0.04em]")} />
                    {c > 0 && chart.columns.length > 2 && (
                      <button type="button" aria-label={`Remove column ${col || c + 1}`} onClick={() => removeColumn(c)} className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted hover:text-red-300">
                        <Minus className="size-3.5" aria-hidden />
                      </button>
                    )}
                  </div>
                </th>
              ))}
              <th className="w-9">
                {chart.columns.length < MAX_COLUMNS && (
                  <button type="button" aria-label="Add a column" onClick={addColumn} className="flex size-9 items-center justify-center rounded-lg text-accent-bright hover:bg-white/5">
                    <Plus className="size-4" aria-hidden />
                  </button>
                )}
              </th>
            </tr>
          </thead>
          <tbody>
            {chart.rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) => (
                  <td key={c}>
                    <input
                      aria-label={c === 0 ? `Size, row ${r + 1}` : `${chart.columns[c] || `Column ${c + 1}`} for size ${row[0] || r + 1}`}
                      value={cell}
                      maxLength={24}
                      inputMode={c === 0 ? "text" : "decimal"}
                      placeholder={c === 0 ? "Size" : "—"}
                      onChange={(e) => setCell(r, c, e.target.value)}
                      className={cn(cellClass, c === 0 ? "font-medium" : "tabular-nums")}
                    />
                  </td>
                ))}
                <td>
                  {chart.rows.length > 1 && (
                    <button type="button" aria-label={`Remove size ${row[0] || r + 1}`} onClick={() => removeRow(r)} className="flex size-9 items-center justify-center rounded-lg text-muted hover:bg-red-500/10 hover:text-red-300">
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {chart.rows.length < MAX_ROWS && (
        <button type="button" onClick={addRow} className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs text-accent-bright transition-colors hover:text-white">
          <Plus className="size-3.5" aria-hidden /> Add a size
        </button>
      )}
    </div>
  );
}
