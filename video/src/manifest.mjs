// @ts-check
/**
 * The capture manifest: which screens were saved and where their key elements sit, so the composition can zoom
 * onto real fields. Pure functions; they return new objects and never mutate their input.
 */

/** @typedef {{ x: number, y: number, width: number, height: number }} Box CSS pixels within the screenshot. */
/** @typedef {{ file: string, scale: number, width: number, height: number, boxes: Record<string, Box>, texts: Record<string, string> }} Shot */
/** @typedef {{ capturedAtUtc: string, shots: Record<string, Shot> }} Manifest */

/**
 * @param {Date} capturedAt
 * @returns {Manifest}
 */
export function createManifest(capturedAt) {
  return { capturedAtUtc: capturedAt.toISOString(), shots: {} };
}

/**
 * Rounds a bounding box to whole CSS pixels. A null box (element not rendered) is an error: the composition needs it.
 * @param {string} label
 * @param {{ x: number, y: number, width: number, height: number } | null} rect
 * @returns {Box}
 */
export function toBox(label, rect) {
  if (!rect) throw new Error(`Element "${label}" has no bounding box (not visible on the page).`);
  return { x: Math.round(rect.x), y: Math.round(rect.y), width: Math.round(rect.width), height: Math.round(rect.height) };
}

/**
 * @param {Manifest} manifest
 * @param {string} name
 * @param {Shot} shot
 * @returns {Manifest}
 */
export function addShot(manifest, name, shot) {
  if (name in manifest.shots) throw new Error(`Shot "${name}" was captured twice.`);
  return { ...manifest, shots: { ...manifest.shots, [name]: shot } };
}

/**
 * Combines a partial capture with the previous manifest: freshly captured screens replace older ones of the same
 * name, the rest are kept.
 * @param {Manifest | null} previous
 * @param {Manifest} fresh
 * @returns {Manifest}
 */
export function mergeManifests(previous, fresh) {
  return { capturedAtUtc: fresh.capturedAtUtc, shots: { ...(previous?.shots ?? {}), ...fresh.shots } };
}
