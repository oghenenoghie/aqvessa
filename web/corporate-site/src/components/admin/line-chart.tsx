"use client";

import { useState } from "react";

export type Point = { label: string; value: number | null };

const W = 720;
const H = 180;

/** One measure over time. Hover, touch or arrow keys read a value; a gap means no value was recorded. */
export function LineChart({ points, unit, name }: { points: readonly Point[]; unit: string; name: string }) {
  const [at, setAt] = useState<number | null>(null);
  const top = Math.max(1, ...points.map((p) => p.value ?? 0));
  const step = 10 ** Math.floor(Math.log10(top));
  const max = Math.ceil(top / step) * step;
  const x = (i: number) => (points.length < 2 ? W / 2 : (i / (points.length - 1)) * W);
  const y = (v: number) => H - (v / max) * (H - 8);
  let open = false;
  const path = points.map((p, i) => {
    if (p.value === null) { open = false; return ""; }
    const part = `${open ? "L" : "M"}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`;
    open = true;
    return part;
  }).join("");
  const shown = at === null ? null : points[at];
  const format = (n: number) => n.toLocaleString("en-GB");
  return (
    <figure className="rounded-md border border-hairline bg-surface p-4">
      <figcaption className="flex flex-wrap justify-between gap-x-4 type-body-sm">
        <span>{name}</span>
        <span aria-live="polite" className="type-mono text-ink-muted">
          {shown ? `${shown.label}: ${shown.value === null ? "no value" : `${format(shown.value)} ${unit}`}` : `Scale 0 to ${format(max)} ${unit}`}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" tabIndex={0}
        aria-label={`${name}, ${points.length} points. Use the left and right arrow keys to read values.`}
        className="mt-4 block h-44 w-full touch-pan-y overflow-visible"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          setAt(Math.max(0, Math.min(points.length - 1, Math.round(((e.clientX - box.left) / box.width) * (points.length - 1)))));
        }}
        onPointerLeave={() => setAt(null)}
        onBlur={() => setAt(null)}
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          setAt((i) => Math.max(0, Math.min(points.length - 1, (i ?? points.length - 1) + (e.key === "ArrowLeft" ? -1 : 1))));
        }}
      >
        {[0, 0.5, 1].map((f) => <line key={f} x1="0" x2={W} y1={y(max * f)} y2={y(max * f)} className="stroke-hairline" vectorEffect="non-scaling-stroke" />)}
        {at !== null ? <line x1={x(at)} x2={x(at)} y1="0" y2={H} className="stroke-ink-muted" vectorEffect="non-scaling-stroke" /> : null}
        <path d={path} fill="none" className="stroke-brand" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="mt-2 flex justify-between type-caption text-ink-muted"><span>{points[0]?.label}</span><span>{points.at(-1)?.label}</span></div>
    </figure>
  );
}
