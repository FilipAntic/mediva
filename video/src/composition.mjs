// @ts-check
/**
 * Entry point of composition.html. Loads the captured screens and fonts, then exposes:
 *   window.compositionReady: Promise<void>
 *   window.renderFrame(timeS): Promise<void>, draws the reel at that time (deterministic, no timers)
 */
import { SCENE_RENDERERS } from "./scenes.mjs";
import { sceneAt } from "./timeline.mjs";

const FONT_CHECKS = ["800 80px Manrope", "400 36px Inter", "600 34px Inter"];
const SERBIAN_SAMPLE = "ČĆŠŽĐčćšžđ";

/** @returns {Promise<Record<string, import("./manifest.mjs").Shot>>} */
async function loadShots() {
  const response = await fetch("captures/manifest.json");
  if (!response.ok) throw new Error(`captures/manifest.json could not be loaded (HTTP ${response.status}). Run pnpm capture first.`);
  /** @type {import("./manifest.mjs").Manifest} */
  const manifest = await response.json();
  return manifest.shots;
}

async function loadFonts() {
  await Promise.all(FONT_CHECKS.map((font) => document.fonts.load(font, SERBIAN_SAMPLE)));
}

/** @param {HTMLElement} stage */
async function waitForImages(stage) {
  await Promise.all([...stage.querySelectorAll("img")].map((image) => image.decode()));
}

/**
 * @param {HTMLElement} stage
 * @param {Record<string, import("./manifest.mjs").Shot>} shots
 * @param {number} timeS
 */
async function drawFrame(stage, shots, timeS) {
  const { scene, localS } = sceneAt(timeS);
  const renderScene = SCENE_RENDERERS[scene.id];
  if (!renderScene) throw new Error(`Scene "${scene.id}" has no renderer.`);
  const nodes = renderScene({ shots, localS, durationS: scene.endS - scene.startS, caption: scene.caption });
  stage.replaceChildren(...nodes.filter((node) => node !== null));
  await waitForImages(stage);
}

const stage = /** @type {HTMLElement} */ (document.getElementById("stage"));
const ready = Promise.all([loadShots(), loadFonts()]).then(([shots]) => shots);

Object.assign(window, {
  compositionReady: ready.then(() => undefined),
  renderFrame: async (/** @type {number} */ timeS) => drawFrame(stage, await ready, timeS),
});
