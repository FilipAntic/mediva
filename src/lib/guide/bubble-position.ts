export interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}
export interface Size {
  width: number;
  height: number;
}

/** Between the highlighted element and the bubble, and between the bubble and the edge of the screen. */
export const BUBBLE_GAP_PX = 14;

const clamp = (value: number, max: number) => Math.max(BUBBLE_GAP_PX, Math.min(value, max));

/** Below the element if it fits, otherwise above it, otherwise beside or over it; always inside the screen. */
export function bubblePosition(target: Box, bubble: Size, viewport: Size): { top: number; left: number } {
  const maxLeft = viewport.width - bubble.width - BUBBLE_GAP_PX;
  const maxTop = viewport.height - bubble.height - BUBBLE_GAP_PX;
  const left = clamp(target.left, maxLeft);
  const below = target.top + target.height + BUBBLE_GAP_PX;
  if (below <= maxTop) return { top: below, left };
  const above = target.top - bubble.height - BUBBLE_GAP_PX;
  if (above >= BUBBLE_GAP_PX) return { top: above, left };
  return { top: clamp(target.top, maxTop), left: clamp(target.left + target.width + BUBBLE_GAP_PX, maxLeft) };
}
