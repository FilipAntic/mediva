/**
 * Small SVG charts for the laboratory overview (no chart library). Thin bars with rounded data ends,
 * a 2px gap between bars, recessive grid, a legend for more than one series, native hover titles.
 * Series colors: validated categorical slots (blue, orange); the orange is below 3:1 on white, so every
 * chart also has a legend and a table view.
 */
export const SERIES_COLORS = ["#257de0", "#f47230"] as const;
const GRID = "#e2e8f0";
const AXIS_TEXT = "#64748b";

/** A round axis maximum and its tick values. */
function niceScale(max: number, ticks = 4): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / ticks;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= raw)!;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

/** Bar with a 4px rounded top, anchored to the baseline. */
function barPath(x: number, y: number, width: number, height: number) {
  const r = Math.min(4, width / 2, height);
  return `M${x},${y + height} V${y + r} Q${x},${y} ${x + r},${y} H${x + width - r} Q${x + width},${y} ${x + width},${y + r} V${y + height} Z`;
}

export function Legend({ names }: { names: string[] }) {
  if (names.length < 2) return null;
  return (
    <ul className="flex flex-wrap gap-4 text-sm text-slate-700">
      {names.map((name, i) => (
        <li key={name} className="flex items-center gap-2">
          <span className="size-3 rounded-sm" style={{ background: SERIES_COLORS[i % SERIES_COLORS.length] }} aria-hidden />
          {name}
        </li>
      ))}
    </ul>
  );
}

/** Grouped vertical bars: one group per category (month), one bar per series (lab). */
export function GroupedBarChart({ categories, series, format, label }: {
  categories: string[];
  series: { name: string; values: number[] }[];
  format: (value: number) => string;
  label: string;
}) {
  const width = 760;
  const height = 240;
  const pad = { left: 56, right: 8, top: 8, bottom: 24 };
  const ticks = niceScale(Math.max(0, ...series.flatMap((s) => s.values)));
  const top = ticks[ticks.length - 1];
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const groupW = plotW / categories.length;
  const barW = Math.max(3, Math.min(18, (groupW - 10) / series.length - 2));
  const y = (v: number) => pad.top + plotH - (v / top) * plotH;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} className="h-auto w-full">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} />
          <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={AXIS_TEXT}>{format(t)}</text>
        </g>
      ))}
      {categories.map((category, ci) => {
        const groupX = pad.left + ci * groupW + (groupW - series.length * (barW + 2) + 2) / 2;
        return (
          <g key={category}>
            {series.map((s, si) => {
              const v = s.values[ci];
              if (!v) return null;
              const x = groupX + si * (barW + 2);
              return (
                <path key={s.name} d={barPath(x, y(v), barW, pad.top + plotH - y(v))} fill={SERIES_COLORS[si % SERIES_COLORS.length]}>
                  <title>{`${category} · ${s.name}: ${format(v)}`}</title>
                </path>
              );
            })}
            <text x={pad.left + ci * groupW + groupW / 2} y={height - 6} textAnchor="middle" fontSize={11} fill={AXIS_TEXT}>{category}</text>
          </g>
        );
      })}
      <line x1={pad.left} x2={width - pad.right} y1={pad.top + plotH} y2={pad.top + plotH} stroke="#94a3b8" strokeWidth={1} />
    </svg>
  );
}

/** Horizontal bars with the value written at the end (one series). */
export function HorizontalBars({ rows, format }: { rows: { name: string; value: number; note?: string }[]; format: (value: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2">
      {rows.map((r) => (
        <li key={r.name} className="grid grid-cols-[minmax(0,14rem)_1fr_auto] items-center gap-3 text-sm" title={`${r.name}: ${format(r.value)}${r.note ? ` · ${r.note}` : ""}`}>
          <span className="truncate text-slate-700">{r.name}</span>
          <span className="h-3 rounded-r bg-slate-100">
            <span className="block h-3 rounded-r" style={{ width: `${(r.value / max) * 100}%`, background: SERIES_COLORS[0] }} />
          </span>
          <span className="w-24 text-right font-semibold tabular-nums text-slate-900">{format(r.value)}</span>
        </li>
      ))}
    </ul>
  );
}
