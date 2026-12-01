// @ts-check
/** Screens from the clinic app, in storyboard order. Each function returns [shotName, Shot] pairs. */
import { goToSettled, saveShot, waitForSettle } from "./browser.mjs";

/** @typedef {import("playwright").Page} Page */
/** @typedef {import("./manifest.mjs").Shot} Shot */
/** @typedef {{ page: Page, appUrl: string, outDir: string, scale: number }} AppCapture */
/** @typedef {[string, Shot]} NamedShot */

const DEMO_PATIENT_LINK = "Nikolić Marko";
const DICTATION_TIMEOUT_MS = 120_000;
const NOTE_FIELD_LABELS = {
  complaint: "Razlog dolaska / tegobe",
  findings: "Klinički nalaz",
  diagnosis: "Dijagnoza",
  treatment: "Urađeno",
  recommendations: "Preporuke i uputstva",
};
const FOLLOW_UP_DATE_LABEL = "Kontrola zakazati do";
const HIGHLIGHTED_TEETH = ["46", "47", "16", "18"];
const FOLLOW_UP_ROWS_SHOWN = 3;
/** Report cards whose amounts count up in the reel. */
const BUSINESS_CARDS = { collected: "Naplaćeno", expenses: "Troškovi", result: "Rezultat" };

/**
 * A card that shows a label and an RSD amount: the innermost element holding both (a tab with the same label
 * holds no amount, so it is skipped).
 * @param {Page} page
 * @param {string} label
 */
function amountCard(page, label) {
  return page.locator("div").filter({ has: page.getByText(label, { exact: true }) }).filter({ hasText: /\d,\d{2}\s*RSD/ }).last();
}

/**
 * @param {AppCapture} capture
 * @param {string} name
 * @param {Omit<Parameters<typeof saveShot>[1], "path" | "file" | "scale">} [options]
 * @returns {Promise<NamedShot>}
 */
async function shoot(capture, name, options = {}) {
  const file = `${name}.png`;
  const shot = await saveShot(capture.page, { ...options, path: `${capture.outDir}/${file}`, file, scale: capture.scale });
  return [name, shot];
}

/**
 * Opens the demo patient's chart card and returns its base path (/patients/<id>).
 * @param {AppCapture} capture
 * @returns {Promise<string>}
 */
async function openDemoPatient(capture) {
  await goToSettled(capture.page, `${capture.appUrl}/patients`);
  const href = await capture.page.getByRole("link", { name: DEMO_PATIENT_LINK }).first().getAttribute("href");
  if (!href) throw new Error(`Demo patient "${DEMO_PATIENT_LINK}" not found. Run the local seed (prisma/seed.ts).`);
  return href;
}

/**
 * An open visit of the demo patient, with the note card scrolled to the top of the screen.
 * @param {AppCapture} capture
 * @param {string} patientPath
 * @returns {Promise<void>}
 */
async function openOpenVisit(capture, patientPath) {
  const { page, appUrl } = capture;
  await goToSettled(page, `${appUrl}${patientPath}/visits`);
  const visitLinks = await page.locator(`a[href^="${patientPath}/visits/"]`).evaluateAll((links) => links.map((link) => link.getAttribute("href")));
  for (const href of new Set(visitLinks)) {
    await goToSettled(page, `${appUrl}${href}`);
    if (await page.getByRole("button", { name: "Otpremi snimak" }).isVisible()) break;
  }
  if (!(await noteCardTitle(page).isVisible())) throw new Error(`No open visit with a note draft for "${DEMO_PATIENT_LINK}".`);
  await scrollNoteCardToTop(page);
}

/** @param {Page} page */
function noteCardTitle(page) {
  return page.getByText("Klinička beleška", { exact: true });
}

/**
 * Keeps the note card at the same place in the "empty" and "filled" shots, so the composition can cross-fade them.
 * @param {Page} page
 * @returns {Promise<void>}
 */
async function scrollNoteCardToTop(page) {
  await noteCardTitle(page).evaluate((element) => window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY - 24));
  await waitForSettle(page);
}

/**
 * The inputs of the note fields, and each field's whole block (label, input and the AI hint under it) for crops.
 * @param {Page} page
 */
function noteFieldBoxes(page) {
  return Object.fromEntries(Object.entries(NOTE_FIELD_LABELS).flatMap(([key, label]) => {
    const input = page.getByLabel(label, { exact: true });
    const block = page.locator("div").filter({ has: input }).filter({ has: page.getByText(label, { exact: true }) }).last();
    return [[key, input], [`${key}Block`, block]];
  }));
}

/**
 * Real dictation run: uploads the spoken clip and waits for the AI draft to fill the note.
 * @param {AppCapture} capture
 * @param {{ patientPath: string, audioPath: string }} input
 * @returns {Promise<NamedShot[]>}
 */
async function captureDictation(capture, { patientPath, audioPath }) {
  const { page } = capture;
  await openOpenVisit(capture, patientPath);
  const empty = await shoot(capture, "dictation-empty", { boxes: { ...noteFieldBoxes(page), dictateButton: page.getByRole("button", { name: "Diktiraj" }) } });
  await page.getByLabel("Otpremi audio snimak diktata").setInputFiles(audioPath);
  await page.waitForFunction((label) => {
    const field = [...document.querySelectorAll("label")].find((element) => element.textContent?.trim() === label)?.control;
    return field instanceof HTMLTextAreaElement && field.value.trim().length > 0;
  }, NOTE_FIELD_LABELS.complaint, { timeout: DICTATION_TIMEOUT_MS });
  await scrollNoteCardToTop(page);
  const transcript = (await page.getByText("Transkript diktata").locator("xpath=..").locator("p").textContent()) ?? "";
  /** @type {Record<string, string>} */
  const texts = { transcript: transcript.trim() };
  for (const [key, label] of Object.entries({ ...NOTE_FIELD_LABELS, followUpDate: FOLLOW_UP_DATE_LABEL })) {
    texts[key] = (await page.getByLabel(label, { exact: true }).inputValue()).trim();
  }
  const filled = await shoot(capture, "dictation-filled", { boxes: noteFieldBoxes(page), texts });
  return [empty, filled];
}

/**
 * The patient's karton: header with name and chart number, the allergy warning and the section tabs.
 * @param {AppCapture} capture
 * @param {string} patientPath
 * @returns {Promise<NamedShot[]>}
 */
async function captureKarton(capture, patientPath) {
  const { page } = capture;
  await goToSettled(page, `${capture.appUrl}${patientPath}`);
  const heading = page.getByRole("heading", { level: 1 }).first();
  const boxes = {
    header: heading.locator("xpath=.."),
    allergy: page.getByText("Alergije:").first().locator("xpath=.."),
    tabs: page.getByRole("link", { name: "Zubni status" }).first().locator("xpath=.."),
  };
  return [await shoot(capture, "karton", { boxes, texts: { patientName: (await heading.innerText()).trim() } })];
}

/**
 * @param {AppCapture} capture
 * @param {string} patientPath
 * @returns {Promise<NamedShot[]>}
 */
async function captureOdontogram(capture, patientPath) {
  const { page } = capture;
  await goToSettled(page, `${capture.appUrl}${patientPath}/chart`);
  const tooth = (/** @type {string} */ number) => page.getByRole("button", { name: new RegExp(`^Zub ${number},`) });
  const toothBoxes = Object.fromEntries(HIGHLIGHTED_TEETH.map((number) => [`tooth${number}`, tooth(number)]));
  const overview = await shoot(capture, "chart", { boxes: { ...toothBoxes, chart: page.getByText("Zubni status", { exact: true }).last() } });
  await tooth("46").click();
  await waitForSettle(page);
  const detail = await shoot(capture, "chart-tooth46", { boxes: { tooth46: tooth("46") } });
  return [overview, detail];
}

/**
 * @param {AppCapture} capture
 * @param {string} patientPath
 * @returns {Promise<NamedShot[]>}
 */
async function captureTreatmentPlan(capture, patientPath) {
  const { page, appUrl } = capture;
  await goToSettled(page, `${appUrl}${patientPath}/plans`);
  const planHref = await page.locator(`a[href^="${patientPath}/plans/"]`).first().getAttribute("href");
  if (!planHref) throw new Error(`Demo patient "${DEMO_PATIENT_LINK}" has no treatment plan.`);
  await goToSettled(page, `${appUrl}${planHref}`);
  const totalCard = amountCard(page, "Ukupno (bez otkazanih)");
  // The innermost element that holds both the card title and the plan rows.
  const planItemsCard = page.locator("div").filter({ has: page.getByText("Stavke plana", { exact: true }) }).filter({ hasText: "RSD" }).last();
  const texts = { total: await totalCard.innerText() };
  return [await shoot(capture, "plan", { boxes: { total: totalCard, items: planItemsCard }, texts })];
}

/**
 * Today, the next day and the week view.
 * @param {AppCapture} capture
 * @returns {Promise<NamedShot[]>}
 */
async function captureCalendar(capture) {
  const { page } = capture;
  await goToSettled(page, `${capture.appUrl}/calendar`);
  const today = await shoot(capture, "calendar-today");
  await page.getByRole("link", { name: "Sledeći" }).click();
  await waitForSettle(page);
  const nextDay = await shoot(capture, "calendar-next");
  await page.getByRole("tab", { name: "Nedelja" }).or(page.getByRole("link", { name: "Nedelja" })).first().click();
  await waitForSettle(page);
  const week = await shoot(capture, "calendar-week");
  return [today, nextDay, week];
}

/**
 * @param {AppCapture} capture
 * @param {string} patientPath
 * @returns {Promise<NamedShot[]>}
 */
async function captureFinance(capture, patientPath) {
  const { page, appUrl } = capture;
  await goToSettled(page, `${appUrl}/business`);
  await page.getByRole("link", { name: "Ova godina" }).or(page.getByRole("button", { name: "Ova godina" })).first().click();
  await waitForSettle(page);
  const cards = Object.fromEntries(Object.entries(BUSINESS_CARDS).map(([key, label]) => [key, amountCard(page, label)]));
  /** @type {Record<string, string>} */
  const texts = {};
  for (const [key, card] of Object.entries(cards)) texts[key] = await card.innerText();
  const business = await shoot(capture, "business", { boxes: cards, texts });
  await goToSettled(page, `${appUrl}${patientPath}/finance`);
  const patientFinance = await shoot(capture, "patient-finance");
  return [business, patientFinance];
}

/**
 * The open follow-up tasks, with the first rows' boxes so they can pop in one by one.
 * @param {AppCapture} capture
 * @returns {Promise<NamedShot>}
 */
async function captureFollowUp(capture) {
  const { page } = capture;
  await goToSettled(page, `${capture.appUrl}/follow-up`);
  const rows = page.locator("main li");
  const rowCount = Math.min(FOLLOW_UP_ROWS_SHOWN, await rows.count());
  if (rowCount === 0) throw new Error("No open follow-up tasks. Run the local seed (prisma/seed.ts).");
  const boxes = Object.fromEntries(Array.from({ length: rowCount }, (_, index) => [`row${index + 1}`, rows.nth(index)]));
  return shoot(capture, "follow-up", { boxes });
}

/** @typedef {(capture: AppCapture, context: { patientPath: () => Promise<string>, audioPath: string }) => Promise<NamedShot[]>} GroupCapture */

/** @type {Record<string, GroupCapture>} */
const APP_GROUP_CAPTURES = {
  home: async (capture) => {
    await goToSettled(capture.page, `${capture.appUrl}/`);
    return [await shoot(capture, "home")];
  },
  dictation: async (capture, { patientPath, audioPath }) => captureDictation(capture, { patientPath: await patientPath(), audioPath }),
  karton: async (capture, { patientPath }) => captureKarton(capture, await patientPath()),
  odontogram: async (capture, { patientPath }) => captureOdontogram(capture, await patientPath()),
  plan: async (capture, { patientPath }) => captureTreatmentPlan(capture, await patientPath()),
  calendar: (capture) => captureCalendar(capture),
  followUp: async (capture) => [await captureFollowUp(capture)],
  finance: async (capture, { patientPath }) => captureFinance(capture, await patientPath()),
};

/**
 * The app screens of the requested groups (the "site" group is captured separately, on a phone).
 * @param {AppCapture} capture
 * @param {{ audioPath: string, groups: readonly string[] }} input
 * @returns {Promise<NamedShot[]>}
 */
export async function captureAppScreens(capture, { audioPath, groups }) {
  /** @type {string | null} */
  let cachedPatientPath = null;
  const patientPath = async () => (cachedPatientPath ??= await openDemoPatient(capture));
  /** @type {NamedShot[]} */
  const shots = [];
  for (const group of groups) {
    const captureGroup = APP_GROUP_CAPTURES[group];
    if (captureGroup) shots.push(...(await captureGroup(capture, { patientPath, audioPath })));
  }
  return shots;
}

/**
 * The in-app notification that a site visitor's request arrived.
 * @param {AppCapture} capture
 * @returns {Promise<NamedShot[]>}
 */
export async function captureRequestNotification(capture) {
  const { page } = capture;
  await goToSettled(page, `${capture.appUrl}/notifications`);
  const newest = page.getByText("Novi zahtev za termin sa sajta", { exact: true }).first().locator("xpath=..");
  return [await shoot(capture, "notifications", { boxes: { newest, bell: page.getByRole("link", { name: /Obaveštenja/ }).first() } })];
}
