import { cn } from "@/lib/utils";

const UPPER = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
const LOWER = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];

/** Compact decorative odontogram (FDI). `marks`: tooth → tone. */
export function MiniOdontogram({ marks = {}, className }: { marks?: Record<number, "treated" | "planned" | "active">; className?: string }) {
  const tone = { treated: "bg-navy-600 border-navy-600", planned: "bg-amber-200 border-amber-400", active: "bg-teal border-teal ring-2 ring-teal/30" };
  const row = (teeth: number[]) => (
    <div className="grid grid-cols-16 gap-[3px]">
      {teeth.map((t) => (
        <span key={t} className={cn("h-3.5 rounded-[3px] border border-line-strong bg-white", marks[t] && tone[marks[t]])} />
      ))}
    </div>
  );
  return <div aria-hidden className={cn("space-y-[3px]", className)}>{row(UPPER)}{row(LOWER)}</div>;
}
