import { cn } from "@/lib/utils";

/**
 * Mediva mark: four nodes joined into an "M" — clinic, patient, care, insight — "connected intelligently".
 * Wordmark in Manrope. Pure SVG/CSS (no image request, crisp at any size).
 */
export function LogoMark({ className, onDark }: { className?: string; onDark?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden>
      <rect width="32" height="32" rx="9" className={onDark ? "fill-white" : "fill-navy"} />
      <path d="M8.5 22.5V10.5L16 17.5L23.5 10.5V22.5" fill="none" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={onDark ? "stroke-navy" : "stroke-white"} />
      <circle cx="8.5" cy="10.5" r="2.1" className="fill-teal" />
      <circle cx="23.5" cy="10.5" r="2.1" className="fill-teal" />
      <circle cx="16" cy="17.5" r="2.1" className="fill-teal-300" />
    </svg>
  );
}

export function Logo({ onDark, className }: { onDark?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark onDark={onDark} />
      <span className={cn("font-display text-[1.05rem] font-extrabold tracking-[0.14em]", onDark ? "text-white" : "text-navy")}>Mediva</span>
    </span>
  );
}
