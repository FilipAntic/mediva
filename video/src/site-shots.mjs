// @ts-check
/** Screens from the Osmeh clinic's public site on a phone: home, price list, request form filled and sent. */
import { goToSettled, saveShot, waitForSettle } from "./browser.mjs";

/** @typedef {import("playwright").Page} Page */
/** @typedef {[string, import("./manifest.mjs").Shot]} NamedShot */

const REQUEST_SENT_TEXT = "Hvala! Zahtev je poslat.";
const REQUEST_TIMEOUT_MS = 15_000;

/**
 * Scrolls the page so the element sits a little below the top of the screen.
 * @param {import("playwright").Locator} locator
 * @returns {Promise<void>}
 */
async function scrollNearTop(locator) {
  await locator.evaluate((element) => window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY - 96));
}

/**
 * Sends one real appointment request (the site allows 5 per hour per visitor).
 * @param {{ page: Page, siteUrl: string, outDir: string, scale: number }} capture
 * @param {{ name: string, phone: string }} visitor
 * @returns {Promise<NamedShot[]>}
 */
export async function captureSiteScreens(capture, visitor) {
  const { page, siteUrl, outDir, scale } = capture;
  const shoot = async (/** @type {string} */ name) => /** @type {NamedShot} */ ([name, await saveShot(page, { path: `${outDir}/${name}.png`, file: `${name}.png`, scale })]);

  await goToSettled(page, `${siteUrl}/`);
  const home = await shoot("site-home");
  await goToSettled(page, `${siteUrl}/cenovnik`);
  const prices = await shoot("site-prices");

  await goToSettled(page, `${siteUrl}/`);
  const nameField = page.locator("input[name=name]");
  await scrollNearTop(nameField);
  await nameField.fill(visitor.name);
  await page.locator("input[name=phone]").fill(visitor.phone);
  await waitForSettle(page);
  const filled = await shoot("site-request-filled");
  await page.getByRole("button", { name: "Pošalji zahtev" }).click();
  await page.getByText(REQUEST_SENT_TEXT).waitFor({ timeout: REQUEST_TIMEOUT_MS });
  await waitForSettle(page);
  const sent = await shoot("site-request-sent");
  return [home, prices, filled, sent];
}
