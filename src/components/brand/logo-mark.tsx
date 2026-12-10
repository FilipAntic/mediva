import { cn } from "@/lib/utils";

/** Mediva colours, the same as the website's logo (website/src/app/icon.svg). */
const NAVY = "#153B53";
const TEAL = "#38A69A";
const TEAL_LIGHT = "#5FC4B8";
const WHITE = "#ffffff";

/**
 * The Mediva mark: four nodes joined into an "M" (clinic, patient, care, insight). Same drawing as the website's
 * logo. Inline SVG, so it is sharp at any size and needs no image request.
 */
export function LogoMark({ className, onDark }: { className?: string; onDark?: boolean }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8 shrink-0", className)} aria-hidden>
      <rect width="32" height="32" rx="9" fill={onDark ? WHITE : NAVY} />
      <path d="M8.5 22.5V10.5L16 17.5L23.5 10.5V22.5" fill="none" stroke={onDark ? NAVY : WHITE} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="8.5" cy="10.5" r="2.1" fill={TEAL} />
      <circle cx="23.5" cy="10.5" r="2.1" fill={TEAL} />
      <circle cx="16" cy="17.5" r="2.1" fill={TEAL_LIGHT} />
    </svg>
  );
}
