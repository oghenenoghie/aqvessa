/**
 * Decorative hero art for inner pages: a solid-colour "frontier plate" echoing the homepage core.
 * Concentric rings with orbiting markers, a lime core, crosshair ticks and a grid of cells that
 * light in sequence. Solid fills only. Hidden from assistive technology.
 */
// 1 = lit, 0 = outline only. A fixed pattern, so server and client render the same markup.
const PATTERN = [
  [1, 0, 0, 1, 0, 0],
  [0, 1, 0, 0, 1, 1],
  [0, 0, 1, 1, 0, 0],
  [1, 0, 1, 0, 0, 1],
  [0, 1, 0, 0, 1, 0],
];

export function PageIntroArt() {
  return (
    <div className="plate" aria-hidden="true">
      <svg viewBox="0 0 400 400" className="plate-svg" focusable="false">
        {/* Crosshair and ticks */}
        <g stroke="var(--brand)" strokeOpacity=".28" strokeWidth="1">
          <line x1="200" y1="8" x2="200" y2="392" />
          <line x1="8" y1="200" x2="392" y2="200" />
        </g>
        <g stroke="var(--brand)" strokeOpacity=".5" strokeWidth="1.5">
          {Array.from({ length: 12 }, (_, i) => {
            const a = (i * Math.PI) / 6;
            const x1 = 200 + Math.cos(a) * 176;
            const y1 = 200 + Math.sin(a) * 176;
            const x2 = 200 + Math.cos(a) * 190;
            const y2 = 200 + Math.sin(a) * 190;
            return <line key={i} x1={x1.toFixed(1)} y1={y1.toFixed(1)} x2={x2.toFixed(1)} y2={y2.toFixed(1)} />;
          })}
        </g>

        {/* Outer ring, slow clockwise, with two markers */}
        <g className="plate-spin plate-spin-slow">
          <circle cx="200" cy="200" r="176" fill="none" stroke="var(--brand)" strokeOpacity=".45" strokeWidth="1.5" />
          <rect x="194" y="18" width="12" height="12" fill="var(--brand)" />
          <circle cx="200" cy="382" r="5" fill="var(--ink)" />
        </g>

        {/* Middle ring, counter-clockwise, dashed */}
        <g className="plate-spin plate-spin-rev">
          <circle cx="200" cy="200" r="128" fill="none" stroke="var(--ink)" strokeOpacity=".35" strokeWidth="1.5" strokeDasharray="3 11" />
          <circle cx="328" cy="200" r="6" fill="var(--brand)" />
        </g>

        {/* Core */}
        <circle cx="200" cy="200" r="84" fill="var(--brand)" />
        <circle cx="200" cy="200" r="52" fill="var(--brand-deep)" />
        <circle cx="200" cy="200" r="16" fill="var(--brand)" className="plate-core" />
      </svg>

      {/* Grid of cells, pinned to the lower right of the plate */}
      <div className="plate-cells">
        {PATTERN.flatMap((row, r) =>
          row.map((lit, c) => (
            <span
              key={`${r}-${c}`}
              className={lit ? "plate-cell plate-cell-lit" : "plate-cell"}
              style={{ ["--cell-delay" as string]: `${((r * 6 + c) * 137) % 2600}ms` }}
            />
          )),
        )}
      </div>
    </div>
  );
}

