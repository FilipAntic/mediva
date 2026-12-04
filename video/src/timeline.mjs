// @ts-check
/** The reel's timing: scenes from the storyboard (spec.md, section 9, item 0) and pure animation helpers. */

export const FRAME_WIDTH = 1080;
export const FRAME_HEIGHT = 1920;
export const DURATION_S = 38;

/** @typedef {{ id: string, startS: number, endS: number, caption: string }} Scene */

/** @type {readonly Scene[]} */
export const SCENES = Object.freeze([
  { id: "hook", startS: 0, endS: 1.5, caption: "„Još pišete kartone posle radnog vremena?“" },
  { id: "dictation", startS: 1.5, endS: 7, caption: "Vi pričate. Mediva piše." },
  { id: "odontogram", startS: 7, endS: 11, caption: "Ceo zubni status, u par klikova" },
  { id: "plan", startS: 11, endS: 14, caption: "Plan terapije sa cenom, odmah" },
  { id: "calendar", startS: 14, endS: 17, caption: "Kalendar za ceo tim" },
  { id: "followUp", startS: 17, endS: 21, caption: "Pacijenti se vraćaju. Sami od sebe." },
  { id: "finance", startS: 21, endS: 24, caption: "Prihodi, troškovi, izveštaj za knjigovođu" },
  { id: "site", startS: 24, endS: 31, caption: "Sajt ordinacije za 10 minuta" },
  { id: "montage", startS: 31, endS: 35, caption: "Sve na jednom mestu." },
  { id: "outro", startS: 35, endS: 38, caption: "Besplatno za početak · Zakažite demo" },
]);

/**
 * @param {number} fps
 * @returns {number}
 */
export function frameCount(fps) {
  if (!Number.isInteger(fps) || fps <= 0) throw new Error(`Frame rate must be a positive whole number, got ${fps}.`);
  return Math.round(DURATION_S * fps);
}

/**
 * @param {number} frameIndex
 * @param {number} fps
 * @returns {number}
 */
export function frameTimeS(frameIndex, fps) {
  if (!Number.isInteger(frameIndex) || frameIndex < 0 || frameIndex >= frameCount(fps)) {
    throw new Error(`Frame ${frameIndex} is outside the reel (0–${frameCount(fps) - 1} at ${fps} fps).`);
  }
  return frameIndex / fps;
}

/**
 * The scene on screen at a time, and the time since that scene started.
 * @param {number} timeS
 * @returns {{ scene: Scene, localS: number }}
 */
export function sceneAt(timeS) {
  const scene = SCENES.find((candidate) => timeS >= candidate.startS && timeS < candidate.endS);
  if (!scene) throw new Error(`Time ${timeS}s is outside the reel (0–${DURATION_S}s).`);
  return { scene, localS: timeS - scene.startS };
}

/** @param {number} value */
export function clamp01(value) {
  return Math.min(1, Math.max(0, value));
}

/**
 * 0 before startS, 1 after endS, linear in between.
 * @param {number} timeS
 * @param {number} startS
 * @param {number} endS
 * @returns {number}
 */
export function progressBetween(timeS, startS, endS) {
  if (endS <= startS) throw new Error(`Animation must end after it starts (${startS}s → ${endS}s).`);
  return clamp01((timeS - startS) / (endS - startS));
}

/** @param {number} progress */
export function easeOutCubic(progress) {
  return 1 - (1 - clamp01(progress)) ** 3;
}

/** @param {number} progress */
export function easeInOutCubic(progress) {
  const p = clamp01(progress);
  return p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
}

/**
 * @param {number} from
 * @param {number} to
 * @param {number} progress
 * @returns {number}
 */
export function mix(from, to, progress) {
  return from + (to - from) * progress;
}

/**
 * The part of the text typed so far (whole characters).
 * @param {string} text
 * @param {number} progress
 * @returns {string}
 */
export function typedText(text, progress) {
  const characters = [...text];
  return characters.slice(0, Math.floor(characters.length * clamp01(progress))).join("");
}

/**
 * @template T
 * @typedef {{ atS: number, value: T }} Keyframe
 */

/**
 * Between which two keyframes the time falls: from the previous value towards the current one, eased over moveS.
 * @template T
 * @param {readonly Keyframe<T>[]} keyframes sorted by atS; the first one should be at 0
 * @param {number} timeS
 * @param {number} moveS
 * @returns {{ from: T, to: T, progress: number }}
 */
export function keyframeAt(keyframes, timeS, moveS) {
  if (keyframes.length === 0) throw new Error("At least one keyframe is needed.");
  const currentIndex = Math.max(0, keyframes.findLastIndex((keyframe) => keyframe.atS <= timeS));
  const current = keyframes[currentIndex];
  const previous = keyframes[Math.max(0, currentIndex - 1)];
  return { from: previous.value, to: current.value, progress: easeInOutCubic(progressBetween(timeS, current.atS, current.atS + moveS)) };
}

/**
 * Start times of montage cuts that get shorter and shorter: durations fall linearly from firstCutS to lastCutS
 * and are scaled so the cuts fill durationS exactly.
 * @param {{ durationS: number, firstCutS: number, lastCutS: number }} options
 * @returns {number[]}
 */
export function acceleratingCutStarts({ durationS, firstCutS, lastCutS }) {
  if (durationS <= 0 || firstCutS <= 0 || lastCutS <= 0) throw new Error("Montage durations must be positive.");
  const cutCount = Math.max(1, Math.round((2 * durationS) / (firstCutS + lastCutS)));
  const durations = Array.from({ length: cutCount }, (_, index) => mix(firstCutS, lastCutS, cutCount === 1 ? 0 : index / (cutCount - 1)));
  const stretch = durationS / durations.reduce((sum, duration) => sum + duration, 0);
  /** @type {number[]} */
  const starts = [];
  let startS = 0;
  for (const duration of durations) {
    starts.push(startS);
    startS += duration * stretch;
  }
  return starts;
}

/**
 * @param {readonly number[]} cutStarts
 * @param {number} localS
 * @returns {number}
 */
export function cutIndexAt(cutStarts, localS) {
  return Math.max(0, cutStarts.findLastIndex((startS) => startS <= localS));
}
