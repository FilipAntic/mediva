// @ts-check
/** Settings for capturing the reel's screens from the LOCAL apps. Pure values and checks, no I/O. */

export const APP_URL = "http://127.0.0.1:3100";
export const SITE_URL = "http://osmeh-demo.localhost:3200";

/** Demo owner of the local Osmeh clinic (prisma/seed.ts). The password comes from SEED_DEFAULT_PASSWORD. */
export const DEMO_OWNER_EMAIL = "vlasnik@demo.medora.local";
export const PASSWORD_ENV_NAME = "SEED_DEFAULT_PASSWORD";

/** App screens: 720×1280 CSS px at 2× = 1440×2560 PNGs, enough headroom to zoom into a 1080×1920 frame. */
export const APP_VIEWPORT = { width: 720, height: 1280 };
export const APP_SCALE = 2;
/** Clinic site: a phone-sized viewport, shown inside a phone mockup. */
export const PHONE_VIEWPORT = { width: 390, height: 844 };
export const PHONE_SCALE = 3;

/** macOS voice for the dictation clip: Croatian, close enough to Serbian for speech-to-text. */
export const DICTATION_VOICE = "Lana";
/** Spoken in the dictation clip. Matches Marko Nikolić's chart (finding on tooth 46). No patient name, as the app asks. */
export const DICTATION_TEXT = [
  "Pacijent dolazi zbog osetljivosti na hladno, dole levo.",
  "Na zubu četrdeset šest duboki karijes, distalno. Perkusija negativna.",
  "Dijagnoza: duboki karijes.",
  "Urađeno: uklonjen karijes, postavljena kompozitna plomba na četrdeset šest.",
  "Preporuka: ne jesti dva sata. Kontrola za šest meseci.",
].join(" ");

/** Fictional visitor for the site request form. */
export const SITE_REQUEST_VISITOR = { name: "Milan Petrović", phone: "064 123 4567" };

const LOCAL_HOSTNAMES = ["127.0.0.1", "localhost"];

/**
 * Throws unless the URL points at this machine (127.0.0.1, localhost or *.localhost).
 * The capture logs in, uploads a dictation and sends a site request, so it must never touch production.
 * @param {string} url
 * @returns {void}
 */
export function assertLocalUrl(url) {
  const { hostname } = new URL(url);
  const isLocal = LOCAL_HOSTNAMES.includes(hostname) || hostname.endsWith(".localhost");
  if (!isLocal) throw new Error(`Refusing to capture from a non-local address (host ${hostname}).`);
}

/**
 * Reads the demo password from the environment, failing fast when it is missing.
 * @param {Record<string, string | undefined>} env
 * @returns {string}
 */
export function readDemoPassword(env) {
  const password = env[PASSWORD_ENV_NAME];
  if (!password) throw new Error(`Set ${PASSWORD_ENV_NAME} to the local demo password before capturing.`);
  return password;
}
