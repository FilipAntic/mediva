// @ts-check
/**
 * Records the "one patient, one day" story by really doing each step in the LOCAL demo apps (local Supabase,
 * fictional patients): a request on the Osmeh site, reception books it, the dentist charts teeth, dictates, plans
 * and checks the balance. After every step it saves a screenshot plus where the cursor goes, into
 * captures/story-run/ and steps.json. Local only; uses the local demo logins from ../.env.local.
 *
 *   node story/record-story.mjs
 */
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { goToSettled, logIn, openCleanPage, waitForSettle } from "../src/browser.mjs";
import { assertLocalUrl } from "../src/config.mjs";

const APP = "http://127.0.0.1:3100";
const SITE = "http://osmeh-demo.localhost:3200";
const OUT = new URL("../captures/story-run/", import.meta.url).pathname;
const AUDIO = new URL("../captures/dictation.wav", import.meta.url).pathname;
const DESKTOP = { viewport: { width: 1600, height: 1000 }, scale: 2 };
const PHONE = { viewport: { width: 390, height: 844 }, scale: 3 };
const PATIENT = "Nikolić Marko";
const NEXT_DAY = "2026-12-07";
const TYPE_EVERY_CHARS = 1;

/** @type {any[]} */
let steps = [];
let shotIndex = 0;
/** Scenes in order; --from=<scene> keeps the steps already recorded before it and records from there. */
const SCENES = ["site", "reception", "chart", "odontogram", "dictation", "plan", "payment", "followup"];
const fromArg = process.argv.find((a) => a.startsWith("--from="))?.slice("--from=".length) ?? "site";
if (!SCENES.includes(fromArg)) throw new Error(`Unknown scene "${fromArg}"`);
const onlyArg = process.argv.find((a) => a.startsWith("--only="))?.slice("--only=".length) ?? null;
if (onlyArg && !SCENES.includes(onlyArg)) throw new Error(`Unknown scene "${onlyArg}"`);
const runs = (/** @type {string} */ scene) => (onlyArg ? scene === onlyArg : SCENES.indexOf(scene) >= SCENES.indexOf(fromArg));

/** @param {import("playwright").Page} page @param {any} step */
async function snap(page, step) {
  const file = `${String(++shotIndex).padStart(3, "0")}.png`;
  await page.screenshot({ path: OUT + file });
  steps.push({ file, ...step });
}

/** Center of an element in CSS px. @param {import("playwright").Locator} locator */
async function center(locator) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) throw new Error("Element has no box");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Moves to and clicks an element, recording the frame before the click. */
async function click(page, locator, step, { after } = {}) {
  const at = await center(locator);
  await snap(page, { ...step, cursor: at, click: true, hold: step.hold ?? 0.5 });
  await locator.click();
  await waitForSettle(page);
  if (after) await snap(page, { ...step, cursor: at, hold: after, result: true });
}

/** Types into a field one character at a time, one frame per character. */
async function type(page, locator, text, step) {
  const at = await center(locator);
  await locator.click();
  for (let i = 0; i < text.length; i++) {
    await locator.pressSequentially(text[i]);
    if ((i + 1) % TYPE_EVERY_CHARS === 0 || i === text.length - 1) await snap(page, { ...step, cursor: at, hold: 0.07 });
  }
  await waitForSettle(page);
}

async function main() {
  assertLocalUrl(APP);
  assertLocalUrl(SITE);
  const env = await readFile(new URL("../../.env.local", import.meta.url), "utf8");
  const pw = (/** @type {string} */ key) => {
    const match = new RegExp(`^${key}=(.+)$`, "m").exec(env);
    if (!match) throw new Error(`${key} missing in .env.local`);
    return match[1].trim();
  };
  if (fromArg === "site" && !onlyArg) {
    await rm(OUT, { recursive: true, force: true });
    await mkdir(OUT, { recursive: true });
  } else {
    const previous = JSON.parse(await readFile(OUT + "steps.json", "utf8")).steps;
    steps = previous.filter((/** @type {any} */ st) => !runs(st.scene));
    shotIndex = Math.max(0, ...previous.map((/** @type {any} */ st) => Number.parseInt(st.file, 10)));
  }
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    if (runs("site")) {
    // A — the patient asks for an appointment on the clinic site, late in the evening.
    const phone = await openCleanPage(browser, PHONE);
    const A = { scene: "site", device: "phone" };
    await goToSettled(phone, `${SITE}/`);
    await snap(phone, { ...A, hold: 1.2 });
    const name = phone.locator("input[name=name]");
    await name.scrollIntoViewIfNeeded();
    await phone.evaluate(() => window.scrollBy(0, -140));
    await waitForSettle(phone);
    await snap(phone, { ...A, hold: 0.5 });
    await type(phone, name, "Marko Nikolić", A);
    await type(phone, phone.locator("input[name=phone]"), "064 111 2233", A);
    await click(phone, phone.getByRole("button", { name: "Pošalji zahtev" }), { ...A, hold: 0.6 });
    await phone.getByText(/primili|poslat/i).first().waitFor({ timeout: 20_000 }).catch(() => {});
    await waitForSettle(phone);
    const sentAt = new Date().toLocaleTimeString("sr-Latn-RS", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Belgrade" });
    await snap(phone, { ...A, hold: 1.6, clockOverride: sentAt });
    }

    if (runs("reception")) {
    // B — next morning, reception sees the request and books the appointment.
    const rec = await openCleanPage(browser, DESKTOP);
    await logIn(rec, { appUrl: APP, email: "recepcija@demo.medora.local", password: pw("LOCAL_DEMO_RECEPTION_PASSWORD") });
    const B = { scene: "reception" };
    await goToSettled(rec, `${APP}/`);
    await snap(rec, { ...B, hold: 0.8 });
    await click(rec, rec.locator('a[href="/notifications"]').first(), B, { after: 1.4 });
    await click(rec, rec.getByRole("link", { name: "Kalendar" }).first(), B, { after: 0.6 });
    await click(rec, rec.getByRole("link", { name: "Novi termin" }).first(), B, { after: 0.6 });
    const search = rec.getByRole("combobox").first();
    await type(rec, search, "Nikol", B);
    await rec.getByRole("option").first().waitFor({ timeout: 10_000 }).catch(() => {});
    await rec.waitForTimeout(600);
    await snap(rec, { ...B, cursor: await center(search), hold: 0.4 });
    await click(rec, rec.getByRole("listbox").getByText("Marko Nikolić").first(), B);
    const doctor = rec.locator("select[name=providerId]").first();
    const doctorOption = await doctor.locator("option", { hasText: "Petrović" }).first().getAttribute("value");
    const doctorAt = await center(doctor);
    if (doctorOption) await doctor.selectOption(doctorOption);
    await waitForSettle(rec);
    await snap(rec, { ...B, cursor: doctorAt, click: true, hold: 0.6 });
    const date = rec.locator("input[name=date]");
    await date.fill(NEXT_DAY);
    await rec.locator("input[name=startTime]").fill("09:30");
    await waitForSettle(rec);
    await snap(rec, { ...B, cursor: await center(date), hold: 0.8 });
    await click(rec, rec.getByRole("button", { name: "Zakaži termin" }), B, { after: 0.8 });
    await goToSettled(rec, `${APP}/calendar?view=day&date=${NEXT_DAY}`);
    await snap(rec, { ...B, hold: 1.4 });
    }

    // C..G — the dentist: chart, odontogram, dictation, plan, payment.
    const doc = await openCleanPage(browser, DESKTOP);
    await logIn(doc, { appUrl: APP, email: "doktor@demo.medora.local", password: pw("LOCAL_DEMO_DOCTOR_PASSWORD") });
    await goToSettled(doc, `${APP}/patients`);
    const href = await doc.getByRole("link", { name: PATIENT }).first().getAttribute("href");
    if (runs("chart")) {
    const C = { scene: "chart" };
    await goToSettled(doc, `${APP}${href}`);
    await snap(doc, { ...C, hold: 1.0 });
    await snap(doc, { ...C, hold: 1.6, cameraOn: await center(doc.getByText("Alergije:").first()) });

    }
    if (runs("odontogram")) {
    const D = { scene: "odontogram" };
    await click(doc, doc.getByRole("link", { name: "Zubni status" }).first(), D, { after: 0.5 });
    for (const [tooth, finding, surfaces] of /** @type {const} */ ([["37", "caries", ["O", "D"]], ["27", "crown", []]])) {
      await click(doc, doc.locator(`button[aria-label^="Zub ${tooth},"]`), D, { after: 0.4 });
      const select = doc.locator("#finding");
      const at = await center(select);
      await select.selectOption(finding);
      await waitForSettle(doc);
      await snap(doc, { ...D, cursor: at, click: true, hold: 0.6 });
      for (const s of surfaces) await click(doc, doc.locator(`label:has(input[name="surfaces[]"][value="${s}"])`), D);
      await click(doc, doc.getByRole("button", { name: "Upiši nalaz" }), D, { after: 1.0 });
    }

    }
    if (runs("dictation")) {
    const E = { scene: "dictation" };
    await click(doc, doc.getByRole("link", { name: "Posete" }).first(), E, { after: 0.4 });
    const visitLinks = await doc.locator(`a[href^="${href}/visits/"]`).evaluateAll((links) => links.map((l) => l.getAttribute("href")));
    for (const v of new Set(visitLinks)) {
      await goToSettled(doc, `${APP}${v}`);
      if (await doc.getByRole("button", { name: "Otpremi snimak" }).isVisible()) break;
    }
    const dictate = doc.getByRole("button", { name: "Diktiraj" });
    await snap(doc, { ...E, cursor: await center(dictate), click: true, hold: 0.8, overlay: "recording" });
    await snap(doc, { ...E, cursor: await center(dictate), hold: 2.4, overlay: "recording" });
    await doc.getByLabel("Otpremi audio snimak diktata").setInputFiles(AUDIO);
    await doc.waitForFunction(() => {
      const field = [...document.querySelectorAll("label")].find((el) => el.textContent?.trim() === "Razlog dolaska / tegobe")?.control;
      return field instanceof HTMLTextAreaElement && field.value.trim().length > 0;
    }, null, { timeout: 120_000 });
    await waitForSettle(doc);
    for (const label of ["Razlog dolaska / tegobe", "Klinički nalaz", "Dijagnoza", "Urađeno", "Preporuke i uputstva"]) {
      await snap(doc, { ...E, hold: 1.0, cameraOn: await center(doc.getByLabel(label, { exact: true })), reveal: label });
    }

    }
    if (runs("plan")) {
    const F = { scene: "plan" };
    await goToSettled(doc, `${APP}${href}/plans`);
    await snap(doc, { ...F, hold: 0.6 });
    const planLink = doc.locator(`a[href^="${href}/plans/"]`).first();
    await click(doc, planLink, F, { after: 0.5 });
    const proc = doc.locator("#procedureId:visible").first();
    const form = proc.locator("xpath=ancestor::form[1]");
    const procAt = await center(proc);
    const option = await proc.locator("option", { hasText: "Kompozitni ispun – dve površine" }).first().getAttribute("value");
    if (option) await proc.selectOption(option);
    const tooth = form.locator("select[name=toothNumber]");
    if (await tooth.count()) await tooth.selectOption("37");
    await waitForSettle(doc);
    await snap(doc, { ...F, cursor: procAt, click: true, hold: 0.9 });
    await click(doc, form.getByRole("button", { name: "Dodaj stavku" }), F, { after: 1.2 });

    }
    if (runs("payment")) {
    const G = { scene: "payment" };
    await goToSettled(doc, `${APP}${href}/finance`);
    await snap(doc, { ...G, hold: 0.6 });
    // The dentist sees the balance; payments are recorded by reception, so no payment is made up here.
    await snap(doc, { ...G, hold: 1.8, cameraOn: await center(doc.getByText("Saldo").first()) });

    }
    if (runs("followup")) {
    const H = { scene: "followup" };
    await goToSettled(doc, `${APP}/follow-up`);
    await snap(doc, { ...H, hold: 2.2 });
    }
  } finally {
    const ordered = steps.map((st, i) => ({ st, i })).sort((a, b) => SCENES.indexOf(a.st.scene) - SCENES.indexOf(b.st.scene) || a.i - b.i).map(({ st }) => st);
    await writeFile(OUT + "steps.json", JSON.stringify({ desktop: DESKTOP, phone: PHONE, steps: ordered }, null, 1));
    await browser.close();
  }
  console.log(`Recorded ${steps.length} steps.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
