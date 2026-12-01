// @ts-check
/**
 * Captures the reel's real screens from the LOCAL apps into captures/ (PNGs + manifest.json).
 *
 *   SEED_DEFAULT_PASSWORD=<local demo password> pnpm capture
 *
 * Side effects on the local demo data: one AI dictation run (paid ElevenLabs + Anthropic calls; the note is not
 * saved) and one appointment request on the Osmeh site, which notifies the clinic. Refuses non-local addresses.
 */
import { execFile } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { promisify } from "node:util";
import { chromium } from "playwright";
import { captureAppScreens, captureRequestNotification } from "./src/app-shots.mjs";
import { logIn, openCleanPage } from "./src/browser.mjs";
import {
  APP_SCALE, APP_URL, APP_VIEWPORT, DEMO_OWNER_EMAIL, DICTATION_TEXT, DICTATION_VOICE, PHONE_SCALE, PHONE_VIEWPORT,
  SITE_REQUEST_VISITOR, SITE_URL, assertLocalUrl, readDemoPassword,
} from "./src/config.mjs";
import { addShot, createManifest } from "./src/manifest.mjs";
import { captureSiteScreens } from "./src/site-shots.mjs";

const OUT_DIR = new URL("./captures", import.meta.url).pathname;
const AUDIO_PATH = `${OUT_DIR}/dictation.wav`;

/** Speaks the dictation text into a 16 kHz WAV with the macOS `say` command. */
async function recordDictationClip() {
  await promisify(execFile)("say", ["-v", DICTATION_VOICE, "--file-format=WAVE", "--data-format=LEI16@16000", "-o", AUDIO_PATH, DICTATION_TEXT]);
}

async function main() {
  assertLocalUrl(APP_URL);
  assertLocalUrl(SITE_URL);
  const password = readDemoPassword(process.env);
  await mkdir(OUT_DIR, { recursive: true });
  await recordDictationClip();

  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const appPage = await openCleanPage(browser, { viewport: APP_VIEWPORT, scale: APP_SCALE });
    await logIn(appPage, { appUrl: APP_URL, email: DEMO_OWNER_EMAIL, password });
    const appCapture = { page: appPage, appUrl: APP_URL, outDir: OUT_DIR, scale: APP_SCALE };
    const appShots = await captureAppScreens(appCapture, { audioPath: AUDIO_PATH });

    const phonePage = await openCleanPage(browser, { viewport: PHONE_VIEWPORT, scale: PHONE_SCALE });
    const siteShots = await captureSiteScreens({ page: phonePage, siteUrl: SITE_URL, outDir: OUT_DIR, scale: PHONE_SCALE }, SITE_REQUEST_VISITOR);
    const notificationShots = await captureRequestNotification(appCapture);

    const manifest = [...appShots, ...siteShots, ...notificationShots]
      .reduce((current, [name, shot]) => addShot(current, name, shot), createManifest(new Date()));
    await writeFile(`${OUT_DIR}/manifest.json`, `${JSON.stringify(manifest, null, 2)}\n`);
    console.log(`Captured ${Object.keys(manifest.shots).length} screens into ${OUT_DIR}.`);
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
