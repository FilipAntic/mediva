import { FINDING_BY_CODE, isPatientRight, isUpper, type Surface } from "@/lib/dental";

export const CHART_COLORS = {
  condition: "#ef4444",
  existing: "#3b82f6",
  planned: "#f59e0b",
  completed: "#16a34a",
} as const;
export type ChartLayer = keyof typeof CHART_COLORS;

/** Priority when several layers mark the same surface: what needs attention first. */
const LAYER_PRIORITY: ChartLayer[] = ["condition", "planned", "completed", "existing"];

export interface ToothMark {
  layer: ChartLayer;
  surfaces: string[];
  /** Finding code for recorded entries (drives whole-tooth markers). */
  finding?: string;
}

function surfaceColor(marks: ToothMark[], s: Surface): string | undefined {
  for (const layer of LAYER_PRIORITY) {
    if (marks.some((m) => m.layer === layer && m.surfaces.includes(s))) return CHART_COLORS[layer];
  }
  return undefined;
}

/**
 * Five-surface tooth diagram. Orientation follows the chart: buccal faces outward (top for upper,
 * bottom for lower teeth), mesial faces the midline.
 */
export function ToothGlyph({ tooth, marks, selected }: { tooth: number; marks: ToothMark[]; selected?: boolean }) {
  const upper = isUpper(tooth);
  const right = isPatientRight(tooth);
  const region: Record<"top" | "bottom" | "left" | "right" | "center", Surface> = {
    top: upper ? "B" : "L",
    bottom: upper ? "L" : "B",
    left: right ? "D" : "M",
    right: right ? "M" : "D",
    center: "O",
  };
  const fill = (r: keyof typeof region) => surfaceColor(marks, region[r]) ?? "#ffffff";
  const whole = marks.filter((m) => m.surfaces.length === 0);
  const has = (code: string) => whole.some((m) => m.finding === code);
  const missing = has("missing");
  const pontic = has("bridge_pontic");
  const denture = has("denture_complete") || has("denture_partial");
  // Missing teeth, bridge pontics and denture teeth have no natural tooth: the diagram is faded.
  const faded = missing || pontic || denture;
  // Any planned work outlines the tooth, so it stays visible even when a finding colors the same surface.
  const plannedWhole = marks.some((m) => m.layer === "planned");
  const completedWhole = whole.some((m) => m.layer === "completed");
  const dot = whole.find((m) => m.finding && FINDING_BY_CODE[m.finding]?.marker === "dot");
  const stroke = "#94a3b8";

  return (
    <svg viewBox="0 0 46 46" className="size-full" aria-hidden>
      <g opacity={faded ? 0.35 : 1}>
        <polygon points="2,2 44,2 32,14 14,14" fill={fill("top")} stroke={stroke} strokeWidth="1" />
        <polygon points="2,44 44,44 32,32 14,32" fill={fill("bottom")} stroke={stroke} strokeWidth="1" />
        <polygon points="2,2 14,14 14,32 2,44" fill={fill("left")} stroke={stroke} strokeWidth="1" />
        <polygon points="44,2 32,14 32,32 44,44" fill={fill("right")} stroke={stroke} strokeWidth="1" />
        <rect x="14" y="14" width="18" height="18" fill={fill("center")} stroke={stroke} strokeWidth="1" />
      </g>
      {(has("crown") || has("bridge")) && <circle cx="23" cy="23" r="20" fill="none" stroke={CHART_COLORS.existing} strokeWidth="3" />}
      {/* A bar across the full width: neighbouring abutments and pontics join into one line, so the bridge reads as one piece. */}
      {(has("bridge") || pontic) && <line data-marker="bridge" x1="0" y1="2" x2="46" y2="2" stroke={CHART_COLORS.existing} strokeWidth="4" />}
      {has("root_canal") && <line x1="23" y1="6" x2="23" y2="40" stroke={CHART_COLORS.existing} strokeWidth="3" />}
      {denture && <text data-marker="denture" x="23" y="29" textAnchor="middle" fontSize="16" fontWeight="700" fill={CHART_COLORS.existing}>P</text>}
      {has("implant") && <text x="23" y="29" textAnchor="middle" fontSize="16" fontWeight="700" fill={CHART_COLORS.existing}>I</text>}
      {missing && <path d="M6 6 L40 40 M40 6 L6 40" stroke="#64748b" strokeWidth="3" />}
      {has("extraction_indicated") && <path d="M6 6 L40 40 M40 6 L6 40" stroke={CHART_COLORS.condition} strokeWidth="3" />}
      {dot && <circle cx="39" cy="7" r="5" fill={CHART_COLORS[dot.layer]} stroke="#fff" strokeWidth="1.5" />}
      {plannedWhole && <rect x="1" y="1" width="44" height="44" fill="none" stroke={CHART_COLORS.planned} strokeWidth="2.5" strokeDasharray="4 3" />}
      {completedWhole && !plannedWhole && <rect x="1" y="1" width="44" height="44" fill="none" stroke={CHART_COLORS.completed} strokeWidth="2.5" />}
      {selected && <rect x="0.5" y="0.5" width="45" height="45" fill="none" stroke="#0f766e" strokeWidth="1.5" rx="3" />}
    </svg>
  );
}
