// @ts-check
/**
 * Renders composition.html to PNG frames with the installed Chrome.
 *
 *   pnpm render                     draft: 540×960, 15 fps → frames/draft/
 *   pnpm render final               final: 1080×1920, 30 fps → frames/final/
 *   pnpm render draft --frames=0,45 only those frames → frames/draft-check/
 */
import { mkdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { frameFileName, parseRenderArgs } from "./src/render-options.mjs";
import { serveDirectory } from "./src/static-files.mjs";
import { FRAME_HEIGHT, FRAME_WIDTH, frameCount, frameTimeS } from "./src/timeline.mjs";

const ROOT_DIR = fileURLToPath(new URL(".", import.meta.url)).replace(/\/$/, "");
const PROGRESS_EVERY_FRAMES = 60;

/** @param {import("./src/render-options.mjs").RenderOptions} options */
async function prepareOutputDir(options) {
  const outDir = `${ROOT_DIR}/frames/${options.frames ? `${options.mode}-check` : options.mode}`;
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  return outDir;
}

async function main() {
  const options = parseRenderArgs(process.argv.slice(2));
  const frames = options.frames ?? Array.from({ length: frameCount(options.fps) }, (_, index) => index);
  const outDir = await prepareOutputDir(options);
  const server = await serveDirectory(ROOT_DIR);
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width: FRAME_WIDTH, height: FRAME_HEIGHT }, deviceScaleFactor: options.pixelScale });
    page.on("pageerror", (error) => console.error("Composition error:", error));
    await page.goto(`${server.baseUrl}/composition.html`);
    await page.evaluate(() => /** @type {any} */ (window).compositionReady);
    for (const [position, frameIndex] of frames.entries()) {
      await page.evaluate((timeS) => /** @type {any} */ (window).renderFrame(timeS), frameTimeS(frameIndex, options.fps));
      await page.screenshot({ path: `${outDir}/${frameFileName(frameIndex)}`, animations: "disabled" });
      if ((position + 1) % PROGRESS_EVERY_FRAMES === 0) console.log(`${position + 1}/${frames.length} frames`);
    }
    console.log(`Rendered ${frames.length} ${options.mode} frames into ${outDir}.`);
  } finally {
    await browser.close();
    await server.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
