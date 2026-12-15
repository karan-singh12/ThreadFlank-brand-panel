"use client";

import { useId, useRef, useState } from "react";
import { formatCompactNumber } from "@/lib/utils";

export type TrendPoint = { date: string; value: number };

const W = 600;
const H = 180;
const PAD_TOP = 12;
const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/** A smooth path through the points (Catmull-Rom turned into cubic Béziers), kept inside the plot. */
function smooth(xy: [number, number][]) {
  if (xy.length < 2) return xy.length ? `M${xy[0][0]},${xy[0][1]}` : "";
  let d = `M${xy[0][0]},${xy[0][1]}`;
  for (let i = 0; i < xy.length - 1; i++) {
    const [x0, y0] = xy[Math.max(0, i - 1)];
    const [x1, y1] = xy[i];
    const [x2, y2] = xy[i + 1];
    const [x3, y3] = xy[Math.min(xy.length - 1, i + 2)];
    const c1y = Math.min(H, Math.max(PAD_TOP, y1 + (y2 - y0) / 6));
    const c2y = Math.min(H, Math.max(PAD_TOP, y2 - (y3 - y1) / 6));
    d += ` C${x1 + (x2 - x0) / 6},${c1y} ${x2 - (x3 - x1) / 6},${c2y} ${x2},${y2}`;
  }
  return d;
}

/**
 * One measure over the period: a 2px line over a soft fill, faint gridlines, and a crosshair with
 * the day's value on hover or touch. A hidden table carries the same numbers for screen readers.
 */
export function TrendChart({ points, label }: { points: TrendPoint[]; label: string }) {
  const gradient = useId();
  const plot = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  const max = Math.max(1, ...points.map((p) => p.value));
  const top = Math.ceil(max / 4) * 4 || 4;
  const x = (i: number) => (points.length > 1 ? (i / (points.length - 1)) * W : W / 2);
  const y = (v: number) => H - (v / top) * (H - PAD_TOP);
  const xy = points.map((p, i) => [x(i), y(p.value)] as [number, number]);
  const line = smooth(xy);
  const area = xy.length ? `${line} L${W},${H} L0,${H} Z` : "";

  const pick = (clientX: number) => {
    const r = plot.current?.getBoundingClientRect();
    if (!r || points.length === 0) return;
    const t = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    setHover(Math.round(t * (points.length - 1)));
  };

  const h = hover != null ? points[hover] : null;
  const hx = hover != null ? (x(hover) / W) * 100 : 0;
  const mid = points[Math.floor(points.length / 2)];

  return (
    <figure className="m-0">
      <div className="flex gap-3">
        {/* Y ticks: top, middle, zero. Recessive, in the muted text ink. */}
        <div className="flex h-[180px] flex-col justify-between pb-0 pt-1.5 text-right text-[10px] tabular-nums text-dim" aria-hidden>
          <span>{formatCompactNumber(top)}</span>
          <span>{formatCompactNumber(top / 2)}</span>
          <span>0</span>
        </div>
        <div
          ref={plot}
          className="relative h-[180px] flex-1 touch-none"
          onPointerMove={(e) => pick(e.clientX)}
          onPointerDown={(e) => pick(e.clientX)}
          onPointerLeave={() => setHover(null)}
          role="img"
          aria-label={`${label} by day`}
        >
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
            <defs>
              <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#7f62f6" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#7f62f6" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[0, 0.5, 1].map((t) => (
              <line key={t} x1={0} x2={W} y1={PAD_TOP + t * (H - PAD_TOP)} y2={PAD_TOP + t * (H - PAD_TOP)} className="stroke-white/[0.07]" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            ))}
            <path d={area} fill={`url(#${gradient})`} />
            <path d={line} fill="none" stroke="#a48dff" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          </svg>

          {h && (
            <>
              <div className="pointer-events-none absolute inset-y-0 w-px bg-white/25" style={{ left: `${hx}%` }} aria-hidden />
              <div
                className="pointer-events-none absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-canvas bg-[#a48dff]"
                style={{ left: `${hx}%`, top: `${(y(h.value) / H) * 100}%` }}
                aria-hidden
              />
              <div
                className="pointer-events-none absolute top-0 z-10 -translate-y-1 whitespace-nowrap rounded-lg border border-white/10 bg-surface px-2.5 py-1.5 text-xs shadow-(--shadow-pop)"
                style={hx > 70 ? { right: `${100 - hx}%`, marginRight: 10 } : { left: `${hx}%`, marginLeft: 10 }}
              >
                <span className="block text-[10px] text-muted">{day(h.date)}</span>
                <span className="font-medium tabular-nums text-white">{h.value.toLocaleString("en-IN")}</span> <span className="text-muted">{label.toLowerCase()}</span>
              </div>
            </>
          )}
        </div>
      </div>
      {points.length > 0 && (
        <div className="mt-2 flex justify-between pl-9 text-[10px] text-dim" aria-hidden>
          <span>{day(points[0].date)}</span>
          {mid && points.length > 2 && <span>{day(mid.date)}</span>}
          <span>{day(points[points.length - 1].date)}</span>
        </div>
      )}
      <table className="sr-only">
        <caption>{label} by day</caption>
        <tbody>
          {points.map((p) => (
            <tr key={p.date}>
              <th scope="row">{day(p.date)}</th>
              <td>{p.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
