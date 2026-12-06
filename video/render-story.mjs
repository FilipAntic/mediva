// @ts-check
/**
 * Renders the "one patient, one day" video (story.html) from captures/story-run/ and encodes it.
 *
 *   node render-story.mjs            all frames → frames/story/ → out/mediva-jedan-dan.mp4
 *   node render-story.mjs --check    a few moments → frames/story-check/
 */
import { execFile } from "node:child_process";
import { mkdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { chromium } from "playwright";
import { frameFileName } from "./src/render-options.mjs";
import { serveDirectory } from "./src/static-files.mjs";
import { STORY_FPS, STORY_HEIGHT, STORY_WIDTH } from "./src/story-timeline.mjs";

const ROOT_DIR = fileURLToPath(new URL(".", import.meta.url)).replace(/\/$/, "");
const CHECK_FRACTIONS = [0.05, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.97];
const FFMPEG_QUALITY = ["-c:v", "libx264", "-preset", "slow", "-crf", "17", "-profile:v", "high", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an"];

async function main() {
  const isCheck = process.argv.includes("--check");
  const outDir = `${ROOT_DIR}/frames/${isCheck ? "story-check" : "story"}`;
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });
  const server = await serveDirectory(ROOT_DIR);
  const browser = await chromium.launch({ channel: "chrome" });
  let count = 0;
  try {
    const page = await browser.newPage({ viewport: { width: STORY_WIDTH, height: STORY_HEIGHT } });
    page.on("pageerror", (error) => console.error("Composition error:", error));
    await page.goto(`${server.baseUrl}/story.html`);
    await page.waitForFunction(() => /** @type {any} */ (window).storyReady === true, null, { timeout: 60_000 });
    const duration = await page.evaluate(() => /** @type {any} */ (window).storyDuration);
    const total = Math.round(duration * STORY_FPS);
    const indexes = isCheck ? CHECK_FRACTIONS.map((f) => Math.round(f * total)) : Array.from({ length: total }, (_, i) => i);
    for (const index of indexes) {
      await page.evaluate((t) => /** @type {any} */ (window).renderFrame(t), index / STORY_FPS);
      await page.screenshot({ path: `${outDir}/${frameFileName(isCheck ? count : index)}`, animations: "disabled" });
      count++;
      if (!isCheck && count % 150 === 0) console.log(`${count}/${total}`);
    }
  } finally {
    await browser.close();
    await server.close();
  }
  if (isCheck) return console.log(`Rendered ${count} check frames into ${outDir}.`);
  await mkdir(`${ROOT_DIR}/out`, { recursive: true });
  await promisify(execFile)("ffmpeg", ["-y", "-framerate", String(STORY_FPS), "-i", `${outDir}/frame-%05d.png`, ...FFMPEG_QUALITY, `${ROOT_DIR}/out/mediva-jedan-dan.mp4`]);
  console.log(`Encoded ${ROOT_DIR}/out/mediva-jedan-dan.mp4 (${count} frames).`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
