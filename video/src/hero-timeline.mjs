// @ts-check
/**
 * Website hero loop (1920×1080, 15 s, no captions): week and day calendar → chart with odontogram → AI dictation card →
 * clinic site on a phone with a request notification → back to the calendar. Pure: state at time t, no DOM.
 * The last frame equals the first, so the video loops without a visible jump.
 */

export const HERO_WIDTH = 1920;
export const HERO_HEIGHT = 1080;
export const HERO_DURATION_S = 15;
export const HERO_FPS = 30;

/** @typedef {[number, number][]} Keys time (s) → value, sorted by time */

/** @param {number} x 0..1 */
export function easeInOut(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

/**
 * Value of an eased keyframe track at time t (held before the first and after the last key).
 * @param {number} t
 * @param {Keys} keys
 */
export function track(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    const [t0, v0] = keys[i - 1];
    if (t <= t1) return v0 + (v1 - v0) * easeInOut((t - t0) / (t1 - t0));
  }
  return keys[keys.length - 1][1];
}

/** Opacity of each app screen inside the browser window (cross-fades). */
const SCREENS = {
  calendarWeek: [[0, 1], [3.2, 1], [3.8, 0], [13.6, 0], [14.3, 1], [15, 1]],
  calendarDay: [[0, 0], [3.2, 0], [3.8, 1], [6, 1], [6.6, 0], [15, 0]],
  chart: [[0, 0], [6, 0], [6.6, 1], [13.6, 1], [14.3, 0], [15, 0]],
};

/** Camera inside the window: zoom and the point it zooms to (fractions of the screen). */
const CAMERA = {
  scale: [[0, 1], [3.2, 1.06], [3.8, 1.06], [5.2, 1.4], [6, 1.4], [6.6, 1], [8.2, 1.55], [10.2, 1.55], [11.4, 1], [15, 1]],
  focusX: [[0, 0.5], [3.2, 0.45], [3.8, 0.5], [5.2, 0.55], [6, 0.55], [6.6, 0.5], [8.2, 0.46], [10.2, 0.46], [11.4, 0.5], [15, 0.5]],
  focusY: [[0, 0.5], [3.2, 0.35], [3.8, 0.3], [5.2, 0.28], [6, 0.28], [6.6, 0.5], [8.2, 0.47], [10.2, 0.47], [11.4, 0.5], [15, 0.5]],
};

/** Floating real screenshots: AI dictation card, phone with the clinic site, request notification. */
const OVERLAYS = {
  dictation: [[0, 0], [8.4, 0], [9, 1], [10.8, 1], [11.3, 0], [15, 0]],
  phone: [[0, 0], [10.8, 0], [11.6, 1], [13.4, 1], [14.1, 0], [15, 0]],
  notification: [[0, 0], [12, 0], [12.4, 1], [13.4, 1], [13.8, 0], [15, 0]],
};

/**
 * Everything the composition needs to draw time t (wraps around the loop).
 * @param {number} timeS
 */
export function heroState(timeS) {
  const t = ((timeS % HERO_DURATION_S) + HERO_DURATION_S) % HERO_DURATION_S;
  const screens = Object.fromEntries(Object.entries(SCREENS).map(([name, keys]) => [name, track(t, /** @type {Keys} */ (keys))]));
  const camera = {
    scale: track(t, /** @type {Keys} */ (CAMERA.scale)),
    focusX: track(t, /** @type {Keys} */ (CAMERA.focusX)),
    focusY: track(t, /** @type {Keys} */ (CAMERA.focusY)),
  };
  const overlays = Object.fromEntries(Object.entries(OVERLAYS).map(([name, keys]) => [name, track(t, /** @type {Keys} */ (keys))]));
  return { screens, camera, overlays };
}

/** @param {number} index @param {number} fps */
export function heroFrameTimeS(index, fps) {
  return index / fps;
}

/** @param {number} fps */
export function heroFrameCount(fps) {
  return Math.round(HERO_DURATION_S * fps);
}
