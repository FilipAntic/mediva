import type { ToothState } from "@/components/demo/data";

/** Shared tooth drawing (no hooks — usable in server screens and the client demo). Colour + text code per state. */
export const TOOTH_STYLE: Record<ToothState, { fill: string; stroke: string; code: string }> = {
  healthy: { fill: "#FFFFFF", stroke: "#C9D8DE", code: "" },
  filling: { fill: "#2A5F7E", stroke: "#2A5F7E", code: "P" },
  caries: { fill: "#FDE2E1", stroke: "#DC2626", code: "K" },
  rootCanal: { fill: "#D7EFEC", stroke: "#1D746A", code: "E" },
  crown: { fill: "#E8D9A8", stroke: "#8A5A00", code: "C" },
  missing: { fill: "#F6F9FA", stroke: "#C9D8DE", code: "×" },
  plannedFilling: { fill: "#FFFFFF", stroke: "#D97706", code: "p" },
  plannedCrown: { fill: "#FFFFFF", stroke: "#D97706", code: "c" },
};

export const UPPER_TEETH = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
export const LOWER_TEETH = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];

export function ToothSvg({ n, state, className }: { n: number; state: ToothState; className?: string }) {
  const s = TOOTH_STYLE[state];
  const planned = state.startsWith("planned");
  const molar = [6, 7, 8].includes(n % 10);
  return (
    <svg viewBox="0 0 28 34" className={className} aria-hidden>
      <path d={molar ? "M4 6c0-3 3-4 5-4 2 0 3 1 5 1s3-1 5-1c2 0 5 1 5 4 0 6-2 10-3 16-.6 4-1.3 9-3.3 9-2.3 0-2-6-3.7-6S12.3 31 10 31c-2 0-2.7-5-3.3-9C5.7 16 4 12 4 6Z" : "M8 5c0-2 2.6-3 6-3s6 1 6 3c0 6-1.6 10-2.4 16-.6 4.6-1.4 10-3.6 10s-3-5.4-3.6-10C9.6 15 8 11 8 5Z"}
        fill={s.fill} stroke={s.stroke} strokeWidth={planned ? 1.6 : 1.3} strokeDasharray={planned ? "3 2" : undefined} opacity={state === "missing" ? 0.5 : 1} />
      {s.code && <text x="14" y="17" textAnchor="middle" fontSize="9" fontWeight="700" fill={state === "filling" ? "#FFFFFF" : s.stroke}>{s.code}</text>}
    </svg>
  );
}
