// @ts-check
/** Render modes and command-line options for render.mjs. Pure. */
import { frameCount } from "./timeline.mjs";

/** Draft: quarter the pixels and half the frames, for quick checks. Final: the Instagram format. */
export const RENDER_MODES = Object.freeze({
  draft: { fps: 15, pixelScale: 0.5 },
  final: { fps: 30, pixelScale: 1 },
});

/** @typedef {keyof typeof RENDER_MODES} RenderModeName */
/** @typedef {{ mode: RenderModeName, fps: number, pixelScale: number, frames: number[] | null }} RenderOptions */

/**
 * Parses `[draft|final] [--frames=0,45,90]`. Without --frames every frame is rendered.
 * @param {readonly string[]} args
 * @returns {RenderOptions}
 */
export function parseRenderArgs(args) {
  const [modeArgument = "draft", ...rest] = args;
  if (!(modeArgument in RENDER_MODES)) throw new Error(`Unknown render mode "${modeArgument}" (use draft or final).`);
  const mode = /** @type {RenderModeName} */ (modeArgument);
  const { fps, pixelScale } = RENDER_MODES[mode];
  /** @type {number[] | null} */
  let frames = null;
  for (const argument of rest) {
    if (!argument.startsWith("--frames=")) throw new Error(`Unknown option "${argument}".`);
    frames = parseFrameList(argument.slice("--frames=".length), fps);
  }
  return { mode, fps, pixelScale, frames };
}

/**
 * @param {string} list "0,45,90"
 * @param {number} fps
 * @returns {number[]}
 */
function parseFrameList(list, fps) {
  const lastFrame = frameCount(fps) - 1;
  const frames = list.split(",").map((part) => (part.trim() === "" ? Number.NaN : Number(part)));
  for (const frame of frames) {
    if (!Number.isInteger(frame) || frame < 0 || frame > lastFrame) throw new Error(`Frame "${frame}" is not between 0 and ${lastFrame} at ${fps} fps.`);
  }
  return [...new Set(frames)].sort((a, b) => a - b);
}

/**
 * File name of a frame: zero-padded so ffmpeg reads them in order.
 * @param {number} frameIndex
 * @returns {string}
 */
export function frameFileName(frameIndex) {
  return `frame-${String(frameIndex).padStart(5, "0")}.png`;
}
