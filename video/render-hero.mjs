// @ts-check
/**
 * Renders the website hero loop (hero.html) and encodes it.
 *
 *   node render-hero.mjs            all frames → frames/hero/ → out/hero-loop.mp4 (+ out/hero-poster.png)
 *   node render-hero.mjs --check    only a few key moments → frames/hero-check/ (for review)
 */
import { execFile } from "node:child_process";
import { copyFile, mkdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { chromium } from "playwright";
import { frameFileName } from "./src/render-options.mjs";
import { serveDirectory } from "./src/static-files.mjs";
import { HERO_FPS, HERO_HEIGHT, HERO_WIDTH, heroFrameCount, heroFrameTimeS } from "./src/hero-timeline.mjs";

const ROOT_DIR = fileURLToPath(new URL(".", import.meta.url)).replace(/\/$/, "");
/** Key moments for review: calendar, week, odontogram zoom, dictation card, phone with notification. */
const CHECK_TIMES_S = [1, 5, 8.6, 9.6, 12.8];
/** High-quality H.264 for a website background: visually lossless, plays everywhere, starts fast. */
const FFMPEG_QUALITY = ["-c:v", "libx264", "-preset", "slow", "-crf", "16", "-profile:v", "high", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an"];

async function main() {
  const isCheck = process.argv.includes("--check");
  const outDir = `${ROOT_DIR}/frames/${isCheck ? "hero-check" : "hero"}`;
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  const indexes = isCheck ? CHECK_TIMES_S.map((t) => Math.round(t * HERO_FPS)) : Array.from({ length: heroFrameCount(HERO_FPS) }, (_, i) => i);
  const server = await serveDirectory(ROOT_DIR);
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({ viewport: { width: HERO_WIDTH, height: HERO_HEIGHT }, deviceScaleFactor: 1 });
    page.on("pageerror", (error) => console.error("Composition error:", error));
    await page.goto(`${server.baseUrl}/hero.html`);
    await page.evaluate(() => /** @type {any} */ (window).heroReady);
    for (const index of indexes) {
      await page.evaluate((timeS) => /** @type {any} */ (window).renderFrame(timeS), heroFrameTimeS(index, HERO_FPS));
      await page.screenshot({ path: `${outDir}/${frameFileName(index)}`, animations: "disabled" });
    }
  } finally {
    await browser.close();
    await server.close();
  }
  if (isCheck) return console.log(`Rendered ${indexes.length} check frames into ${outDir}.`);
  await mkdir(`${ROOT_DIR}/out`, { recursive: true });
  await promisify(execFile)("ffmpeg", ["-y", "-framerate", String(HERO_FPS), "-i", `${outDir}/frame-%05d.png`, ...FFMPEG_QUALITY, `${ROOT_DIR}/out/hero-loop.mp4`]);
  await copyFile(`${outDir}/${frameFileName(0)}`, `${ROOT_DIR}/out/hero-poster.png`);
  console.log(`Encoded ${ROOT_DIR}/out/hero-loop.mp4 (${indexes.length} frames).`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
