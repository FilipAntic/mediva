// @ts-check
/**
 * Encodes rendered frames with ffmpeg (`brew install ffmpeg`).
 *
 *   pnpm encode          frames/draft/ → out/reel-draft.mp4
 *   pnpm encode final    frames/final/ → out/reel.mp4
 */
import { execFile } from "node:child_process";
import { access, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { buildFfmpegArgs } from "./src/encode-options.mjs";
import { frameFileName, parseRenderArgs } from "./src/render-options.mjs";

const ROOT_DIR = fileURLToPath(new URL(".", import.meta.url)).replace(/\/$/, "");
const OUT_FILES = { draft: "reel-draft.mp4", final: "reel.mp4" };

async function main() {
  const { mode, fps } = parseRenderArgs(process.argv.slice(2, 3));
  const framesDir = `${ROOT_DIR}/frames/${mode}`;
  await access(`${framesDir}/${frameFileName(0)}`).catch(() => {
    throw new Error(`No frames in ${framesDir}. Run pnpm render ${mode} first.`);
  });
  await mkdir(`${ROOT_DIR}/out`, { recursive: true });
  const outFile = `${ROOT_DIR}/out/${OUT_FILES[mode]}`;
  await promisify(execFile)("ffmpeg", buildFfmpegArgs({ framesDir, fps, outFile, mode }));
  console.log(`Encoded ${outFile}.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
