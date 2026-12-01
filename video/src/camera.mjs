// @ts-check
/** Camera moves over a screenshot: fit it to a window, then zoom so a chosen element sits in the middle. Pure. */
import { mix } from "./timeline.mjs";

/** @typedef {{ width: number, height: number }} Size */
/** @typedef {import("./manifest.mjs").Box} Box */
/** @typedef {{ scale: number, translateX: number, translateY: number }} Transform */
/** @typedef {{ box: Box | null, zoom: number }} Focus */

/**
 * Keeps the content covering the window: no empty edge shows unless the content is smaller than the window.
 * @param {number} offset
 * @param {number} windowLength
 * @param {number} contentLength
 */
function clampOffset(offset, windowLength, contentLength) {
  if (contentLength <= windowLength) return 0;
  return Math.min(0, Math.max(windowLength - contentLength, offset));
}

/**
 * The transform that shows content (CSS px) in a window: fitted to the window's width, times zoom, centred on box.
 * Without a box the view stays at the top of the content.
 * @param {{ window: Size, content: Size, focus: Focus }} options
 * @returns {Transform}
 */
export function focusTransform({ window, content, focus }) {
  if (focus.zoom < 1) throw new Error(`Zoom must be at least 1, got ${focus.zoom}.`);
  const scale = (window.width / content.width) * focus.zoom;
  if (!focus.box) return { scale, translateX: clampOffset(0, window.width, content.width * scale), translateY: 0 };
  const centerX = focus.box.x + focus.box.width / 2;
  const centerY = focus.box.y + focus.box.height / 2;
  return {
    scale,
    translateX: clampOffset(window.width / 2 - centerX * scale, window.width, content.width * scale),
    translateY: clampOffset(window.height / 2 - centerY * scale, window.height, content.height * scale),
  };
}

/**
 * @param {Transform} from
 * @param {Transform} to
 * @param {number} progress
 * @returns {Transform}
 */
export function mixTransforms(from, to, progress) {
  return {
    scale: mix(from.scale, to.scale, progress),
    translateX: mix(from.translateX, to.translateX, progress),
    translateY: mix(from.translateY, to.translateY, progress),
  };
}
