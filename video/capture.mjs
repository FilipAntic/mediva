// @ts-check
/**
 * Captures the reel's real screens from the LOCAL apps into captures/ (PNGs + manifest.json).
 *
 *   SEED_DEFAULT_PASSWORD=<local demo password> pnpm capture [--only=karton,site]
 *
 * Side effects on the local demo data, only for these groups: "dictation" makes one real AI dictation run (paid
 * ElevenLabs + Anthropic calls; the note is not saved); "site" sends one appointment request on the Osmeh site, which
 * notifies the clinic. Other groups only read. A partial run merges into the existing manifest. Refuses non-local
 * addresses.
 */
import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { promisify } from "node:util";
import { chromium } from "playwright";
import { captureAppScreens, captureRequestNotification } from "./src/app-shots.mjs";
import { logIn, openCleanPage } from "./src/browser.mjs";
import {
  APP_SCALE, APP_URL, APP_VIEWPORT, DEMO_OWNER_EMAIL, DICTATION_TEXT, DICTATION_VOICE, PHONE_SCALE, PHONE_VIEWPORT,
  SITE_REQUEST_VISITOR, SITE_URL, assertLocalUrl, parseCaptureArgs, readDemoPassword,
} from "./src/config.mjs";
import { addShot, createManifest, mergeManifests } from "./src/manifest.mjs";
import { captureSiteScreens } from "./src/site-shots.mjs";

const OUT_DIR = new URL("./captures", import.meta.url).pathname;
const AUDIO_PATH = `${OUT_DIR}/dictation.wav`;
const MANIFEST_PATH = `${OUT_DIR}/manifest.json`;

/** The manifest of an earlier capture, or null when there is none yet. */
async function readPreviousManifest() {
  try {
    return JSON.parse(await readFile(MANIFEST_PATH, "utf8"));
  } catch (error) {
    if (/** @type {NodeJS.ErrnoException} */ (error).code === "ENOENT") return null;
    throw new Error(`Could not read ${MANIFEST_PATH}`, { cause: error });
  }
}

/**
 * Merges freshly captured screens into captures/manifest.json.
 * @param {[string, import("./src/manifest.mjs").Shot][]} shots
 */
async function saveShots(shots) {
  const fresh = shots.reduce((current, [name, shot]) => addShot(current, name, shot), createManifest(new Date()));
  const manifest = mergeManifests(await readPreviousManifest(), fresh);
  await writeFile(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Saved ${shots.length} screens; the manifest now lists ${Object.keys(manifest.shots).length}.`);
}

/** Speaks the dictation text into a 16 kHz WAV with the macOS `say` command. */
async function recordDictationClip() {
  await promisify(execFile)("say", ["-v", DICTATION_VOICE, "--file-format=WAVE", "--data-format=LEI16@16000", "-o", AUDIO_PATH, DICTATION_TEXT]);
}

async function main() {
  assertLocalUrl(APP_URL);
  assertLocalUrl(SITE_URL);
  const groups = parseCaptureArgs(process.argv.slice(2));
  const password = readDemoPassword(process.env);
  await mkdir(OUT_DIR, { recursive: true });
  if (groups.includes("dictation")) await recordDictationClip();

  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const appPage = await openCleanPage(browser, { viewport: APP_VIEWPORT, scale: APP_SCALE });
    await logIn(appPage, { appUrl: APP_URL, email: DEMO_OWNER_EMAIL, password });
    const appCapture = { page: appPage, appUrl: APP_URL, outDir: OUT_DIR, scale: APP_SCALE };
    // Saved before the site group, so a refused site request (5 per hour) does not lose the paid dictation run.
    await saveShots(await captureAppScreens(appCapture, { audioPath: AUDIO_PATH, groups }));
    if (groups.includes("site")) {
      const phonePage = await openCleanPage(browser, { viewport: PHONE_VIEWPORT, scale: PHONE_SCALE });
      const siteShots = await captureSiteScreens({ page: phonePage, siteUrl: SITE_URL, outDir: OUT_DIR, scale: PHONE_SCALE }, SITE_REQUEST_VISITOR);
      await saveShots([...siteShots, ...(await captureRequestNotification(appCapture))]);
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
