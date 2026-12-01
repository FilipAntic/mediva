// @ts-check
/** Thin Playwright adapter: opens a clean browser context, logs in, saves a screenshot with element boxes. */
import { toBox } from "./manifest.mjs";

/** @typedef {import("playwright").Page} Page */
/** @typedef {import("playwright").Locator} Locator */
/** @typedef {import("./manifest.mjs").Shot} Shot */

/** Hides the Next.js dev badge and scrollbars, and stops the text cursor blinking, so screens look like production. */
const CLEAN_SCREEN_CSS = `
  nextjs-portal { display: none !important; }
  html { scrollbar-width: none; }
  ::-webkit-scrollbar { display: none; }
  * { caret-color: transparent !important; }
`;
const SETTLE_MS = 400;

/**
 * @param {import("playwright").Browser} browser
 * @param {{ viewport: { width: number, height: number }, scale: number }} options
 * @returns {Promise<Page>}
 */
export async function openCleanPage(browser, { viewport, scale }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: scale, locale: "sr-Latn-RS", timezoneId: "Europe/Belgrade" });
  await context.addInitScript((css) => {
    document.addEventListener("DOMContentLoaded", () => {
      const style = document.createElement("style");
      style.textContent = css;
      document.head.append(style);
    });
  }, CLEAN_SCREEN_CSS);
  return context.newPage();
}

/**
 * @param {Page} page
 * @param {{ appUrl: string, email: string, password: string }} login
 * @returns {Promise<void>}
 */
export async function logIn(page, { appUrl, email, password }) {
  await page.goto(`${appUrl}/login`);
  await page.fill("input[name=email]", email);
  await page.fill("input[name=password]", password);
  await Promise.all([page.waitForURL((url) => !url.pathname.startsWith("/login")), page.click("button[type=submit]")]);
}

/**
 * @param {Page} page
 * @param {string} url
 * @returns {Promise<void>}
 */
export async function goToSettled(page, url) {
  await page.goto(url, { waitUntil: "networkidle" });
  await waitForSettle(page);
}

/**
 * Waits for the network to go quiet and fonts and layout to settle after a click or navigation.
 * @param {Page} page
 * @returns {Promise<void>}
 */
export async function waitForSettle(page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(SETTLE_MS);
}

/**
 * Saves the visible viewport and the boxes of the named elements (CSS px, relative to the screenshot).
 * @param {Page} page
 * @param {{ path: string, file: string, scale: number, boxes?: Record<string, Locator>, texts?: Record<string, string> }} options
 * @returns {Promise<Shot>}
 */
export async function saveShot(page, { path, file, scale, boxes = {}, texts = {} }) {
  /** @type {Record<string, import("./manifest.mjs").Box>} */
  const boxesByName = {};
  for (const [name, locator] of Object.entries(boxes)) boxesByName[name] = toBox(name, await locator.boundingBox());
  await page.screenshot({ path, animations: "disabled", caret: "hide" });
  const viewport = page.viewportSize();
  if (!viewport) throw new Error(`Page for ${file} has no viewport size.`);
  return { file, scale, width: viewport.width, height: viewport.height, boxes: boxesByName, texts };
}
