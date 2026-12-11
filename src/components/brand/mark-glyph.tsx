/**
 * The Mediva "M" (strokes and nodes) without its tile, for a navy background. Plain SVG with inline sizes,
 * so the same drawing works in the app and in generated images (`next/og`), e.g. launch screens and icons.
 */
export function MarkGlyph({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden>
      <path d="M8.5 22.5V10.5L16 17.5L23.5 10.5V22.5" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="8.5" cy="10.5" r="2.1" fill="#38A69A" />
      <circle cx="23.5" cy="10.5" r="2.1" fill="#38A69A" />
      <circle cx="16" cy="17.5" r="2.1" fill="#5FC4B8" />
    </svg>
  );
}
