// @ts-check
/** One function per storyboard scene: given the scene-local time, returns the frame's elements. */
import { countUpPara, formatRsd, parseRsdPara } from "./money.mjs";
import {
  CARD, COLORS, DISPLAY_FONT, PHONE, background, cameraAt, caption, crop, h, logoMark, micIcon, phone, phoneScreenSize,
  ring, screenCard, shotLayer, shotNamed, transformFor,
} from "./stage.mjs";
import { acceleratingCutStarts, cutIndexAt, easeInOutCubic, easeOutCubic, mix, progressBetween, typedText } from "./timeline.mjs";

/** @typedef {Record<string, import("./manifest.mjs").Shot>} Shots */
/** @typedef {{ shots: Shots, localS: number, durationS: number, caption: string }} SceneInput */

const CARD_WINDOW = { width: CARD.width, height: CARD.height };
const TRANSCRIPT_VISIBLE_CHARACTERS = 72;
const WAVEFORM_BARS = 26;
/** The notification's text sits in the left part of its row; the rest is empty. */
const NOTIFICATION_TEXT_SHARE = 0.6;
const NOTIFICATION_WIDTH_PX = 860;
const MONTAGE_SHOTS = ["home", "dictation-filled", "chart", "plan", "calendar-week", "follow-up", "business", "site-prices", "notifications", "patient-finance", "calendar-today", "site-home"];

/** @param {number} opacity @param {Node} node */
function faded(opacity, node) {
  return h("div", { position: "absolute", inset: "0", opacity: String(opacity) }, node);
}

/** @param {SceneInput} input */
function hook({ localS, caption: text }) {
  const isCursorOn = Math.floor(localS * 4) % 2 === 0;
  const typed = typedText(text, progressBetween(localS, 0.05, 1.1));
  return [h("div", {
    position: "absolute", inset: "0", background: "#000", color: COLORS.white, display: "flex", alignItems: "center", justifyContent: "center",
    padding: "0 90px", textAlign: "center", fontFamily: DISPLAY_FONT, fontWeight: "800", fontSize: "88px", lineHeight: "1.12", letterSpacing: "-0.02em",
  }, h("span", {}, typed, h("span", { color: COLORS.teal300, opacity: isCursorOn ? "1" : "0" }, "|")))];
}

/** Microphone, live waveform and the real transcript typing in. @param {string} transcript @param {number} localS */
function dictationBubble(transcript, localS) {
  const opacity = progressBetween(localS, 0, 0.25) * (1 - progressBetween(localS, 2.35, 2.65));
  const typed = typedText(transcript, progressBetween(localS, 0.25, 2.4));
  const bars = Array.from({ length: WAVEFORM_BARS }, (_, index) => {
    const level = Math.abs(Math.sin(localS * 9 + index * 0.7) * Math.sin(localS * 3.1 + index * 1.3));
    return h("div", { width: "8px", height: `${14 + 70 * level}px`, borderRadius: "4px", background: COLORS.teal300 });
  });
  const mic = h("div", { width: "104px", height: "104px", flex: "none", borderRadius: "52px", background: COLORS.teal, display: "flex", alignItems: "center", justifyContent: "center" }, micIcon(54));
  return h("div", {
    position: "absolute", left: "90px", right: "90px", top: "1430px", padding: "34px 40px", borderRadius: "40px", background: COLORS.navy, color: COLORS.white,
    boxShadow: "0 30px 70px rgba(12, 36, 54, 0.35)", opacity: String(opacity), transform: `translateY(${(1 - easeOutCubic(progressBetween(localS, 0, 0.3))) * 60}px)`,
  },
  h("div", { display: "flex", alignItems: "center", gap: "28px" }, mic, h("div", { display: "flex", alignItems: "center", gap: "7px", height: "90px" }, ...bars)),
  h("div", { marginTop: "22px", fontSize: "36px", lineHeight: "1.35", minHeight: "98px" }, typed.length > TRANSCRIPT_VISIBLE_CHARACTERS ? `…${typed.slice(-TRANSCRIPT_VISIBLE_CHARACTERS)}` : typed));
}

/** @param {SceneInput} input */
function dictation({ shots, localS, caption: text }) {
  const empty = shotNamed(shots, "dictation-empty");
  const filled = shotNamed(shots, "dictation-filled");
  const fillS = 2.4;
  const fields = ["complaint", "findings", "diagnosis", "treatment", "recommendations"];
  const fieldTimesS = [2.7, 3.3, 3.9, 4.4, 4.9];
  const keyframes = [{ atS: 0, value: { box: "complaint", zoom: 1.12 } }, ...fields.map((box, index) => ({ atS: fieldTimesS[index], value: { box, zoom: 1.7 } })), { atS: 5.2, value: { box: "complaint", zoom: 1 } }];
  const currentField = fields[Math.max(0, fieldTimesS.findLastIndex((atS) => atS <= localS))];
  const ringOpacity = localS >= fieldTimesS[0] && localS < 5.2 ? 1 : 0;
  const fillProgress = progressBetween(localS, fillS, fillS + 0.3);
  const emptyLayer = shotLayer(empty, cameraAt(empty, CARD_WINDOW, keyframes, localS));
  const filledLayer = shotLayer(filled, cameraAt(filled, CARD_WINDOW, keyframes, localS), ring(filled.boxes[currentField], ringOpacity));
  return [background(), caption(text, localS), screenCard(emptyLayer, faded(fillProgress, filledLayer)), dictationBubble(filled.texts.transcript ?? "", localS)];
}

/** @param {SceneInput} input */
function odontogram({ shots, localS, caption: text }) {
  const chart = shotNamed(shots, "chart");
  const detail = shotNamed(shots, "chart-tooth46");
  const switchS = 2.4;
  const chartKeyframes = [{ atS: 0, value: { box: null, zoom: 1 } }, { atS: 0.3, value: { box: "tooth46", zoom: 2.6 } }, { atS: 1.2, value: { box: "tooth16", zoom: 2.6 } }, { atS: 1.9, value: { box: "chart", zoom: 1.15 } }];
  const pulse = (/** @type {number} */ startS) => (localS >= startS && localS < startS + 0.9 ? 1 - progressBetween(localS, startS + 0.5, startS + 0.9) : 0);
  const chartLayer = shotLayer(chart, cameraAt(chart, CARD_WINDOW, chartKeyframes, localS), ring(chart.boxes.tooth46, pulse(0.6), 4), ring(chart.boxes.tooth16, pulse(1.5), 4));
  const detailLayer = shotLayer(detail, cameraAt(detail, CARD_WINDOW, [{ atS: 0, value: { box: "tooth46", zoom: 1.8 } }, { atS: 0.15, value: { box: null, zoom: 1 } }], localS - switchS), ring(detail.boxes.tooth46, 1, 4));
  const switchProgress = easeOutCubic(progressBetween(localS, switchS, switchS + 0.25));
  return [background(), caption(text, localS), screenCard(chartLayer, faded(switchProgress, detailLayer))];
}

/** A white panel at the bottom with amounts counting up. @param {{ label: string, para: number, startS: number }[]} rows @param {number} localS */
function countUpPanel(rows, localS) {
  const appear = easeOutCubic(progressBetween(localS, rows[0].startS - 0.15, rows[0].startS + 0.2));
  const isSingle = rows.length === 1;
  const lines = rows.map(({ label, para, startS }) => h("div", { display: "flex", flexDirection: isSingle ? "column" : "row", justifyContent: "space-between", alignItems: isSingle ? "flex-start" : "baseline", gap: isSingle ? "4px" : "24px", padding: "10px 0" },
    h("span", { fontSize: "34px", color: COLORS.muted, fontWeight: "600" }, label),
    h("span", { fontFamily: DISPLAY_FONT, fontWeight: "800", fontSize: isSingle ? "96px" : "58px", color: COLORS.navy, fontVariantNumeric: "tabular-nums" }, formatRsd(countUpPara(para, easeOutCubic(progressBetween(localS, startS, startS + 1.0)))))));
  return h("div", {
    position: "absolute", left: "90px", right: "90px", bottom: "120px", padding: "30px 44px", borderRadius: "36px", background: COLORS.white,
    border: `3px solid ${COLORS.teal}`, boxShadow: "0 30px 70px rgba(21, 59, 83, 0.25)", opacity: String(appear), transform: `translateY(${(1 - appear) * 50}px)`,
  }, ...lines);
}

/** The label and amount of a captured card ("Ukupno (bez otkazanih)\n20.500,00 RSD"). @param {string} cardText */
function labelledAmount(cardText) {
  const label = cardText.split("\n")[0].trim();
  // Some cards show their label in capitals through CSS; the panel uses sentence case.
  return { label: label.charAt(0) + label.slice(1).toLocaleLowerCase("sr-Latn"), para: parseRsdPara(cardText) };
}

/** @param {SceneInput} input */
function plan({ shots, localS, caption: text }) {
  const shot = shotNamed(shots, "plan");
  const keyframes = [{ atS: 0, value: { box: null, zoom: 1 } }, { atS: 0.3, value: { box: "items", zoom: 1.15 } }, { atS: 1.1, value: { box: "total", zoom: 1.9 } }];
  const total = labelledAmount(shot.texts.total ?? "");
  return [background(), caption(text, localS), screenCard(shotLayer(shot, cameraAt(shot, CARD_WINDOW, keyframes, localS), ring(shot.boxes.total, progressBetween(localS, 1.4, 1.6)))), countUpPanel([{ ...total, startS: 1.3 }], localS)];
}

/** @param {SceneInput} input */
function calendar({ shots, localS, caption: text }) {
  const days = ["calendar-today", "calendar-next", "calendar-week"].map((name) => shotNamed(shots, name));
  const swipes = [{ startS: 1.0, endS: 1.35 }, { startS: 1.95, endS: 2.3 }];
  const position = swipes.reduce((sum, swipe) => sum + easeInOutCubic(progressBetween(localS, swipe.startS, swipe.endS)), 0);
  const strip = days.map((shot, index) => h("div", { position: "absolute", left: `${(index - position) * CARD.width}px`, top: "0", width: `${CARD.width}px`, height: `${CARD.height}px` }, shotLayer(shot, transformFor(shot, CARD_WINDOW, { box: null, zoom: 1 }))));
  const activeSwipe = swipes.find((swipe) => localS >= swipe.startS - 0.1 && localS < swipe.endS + 0.1);
  const finger = activeSwipe
    ? h("div", { position: "absolute", top: `${CARD.y + 700}px`, left: `${mix(CARD.x + 760, CARD.x + 200, progressBetween(localS, activeSwipe.startS - 0.1, activeSwipe.endS))}px`, width: "90px", height: "90px", borderRadius: "45px", background: "rgba(21, 59, 83, 0.35)", border: "4px solid rgba(255,255,255,0.9)" })
    : null;
  return [background(), caption(text, localS), screenCard(...strip), finger];
}

/** @param {SceneInput} input */
function followUp({ shots, localS, caption: text }) {
  const shot = shotNamed(shots, "follow-up");
  const rowNames = Object.keys(shot.boxes).filter((name) => name.startsWith("row"));
  const overlays = rowNames.flatMap((name, index) => {
    const box = shot.boxes[name];
    const pop = easeOutCubic(progressBetween(localS, 0.45 + index * 0.4, 0.75 + index * 0.4));
    const cover = h("div", { position: "absolute", left: `${box.x}px`, top: `${box.y}px`, width: `${box.width}px`, height: `${box.height}px`, background: COLORS.white });
    const row = crop(shot, box, { opacity: String(pop), transform: `scale(${mix(0.9, 1, pop)})`, boxShadow: `0 ${12 * pop}px ${30 * pop}px rgba(21, 59, 83, ${0.18 * (1 - progressBetween(localS, 2.4, 2.8))})`, background: COLORS.white, borderRadius: "10px" });
    return [cover, row];
  });
  const keyframes = [{ atS: 0, value: { box: null, zoom: 1 } }, { atS: 0.3, value: { box: "row2", zoom: 1.3 } }];
  return [background(), caption(text, localS), screenCard(shotLayer(shot, cameraAt(shot, CARD_WINDOW, keyframes, localS), ...overlays))];
}

/** @param {SceneInput} input */
function finance({ shots, localS, caption: text }) {
  const shot = shotNamed(shots, "business");
  const keyframes = [{ atS: 0, value: { box: null, zoom: 1 } }, { atS: 0.2, value: { box: "collected", zoom: 1.25 } }];
  const rows = ["collected", "expenses", "result"].map((key, index) => ({ ...labelledAmount(shot.texts[key] ?? ""), startS: 0.4 + index * 0.25 }));
  return [background(), caption(text, localS), screenCard(shotLayer(shot, cameraAt(shot, CARD_WINDOW, keyframes, localS))), countUpPanel(rows, localS)];
}

/** @param {SceneInput} input */
function site({ shots, localS, caption: text }) {
  const pages = [{ name: "site-home", atS: 0 }, { name: "site-prices", atS: 1.7 }, { name: "site-request-filled", atS: 3.2 }, { name: "site-request-sent", atS: 4.4 }];
  const first = shotNamed(shots, pages[0].name);
  const screen = phoneScreenSize(first);
  const window = { width: screen.width, height: screen.height };
  const layers = pages.map(({ name, atS }, index) => {
    const shot = shotNamed(shots, name);
    const slide = index === 0 ? 1 : easeOutCubic(progressBetween(localS, atS, atS + 0.3));
    return h("div", { position: "absolute", inset: "0", transform: `translateX(${(1 - slide) * screen.width}px)` }, shotLayer(shot, transformFor(shot, window, { box: null, zoom: 1 })));
  });
  const moveAside = easeInOutCubic(progressBetween(localS, 5.1, 5.6));
  const centeredX = (1080 - PHONE.width) / 2;
  const phoneNode = phone(first, { x: mix(centeredX, 40, moveAside), y: mix(PHONE.y, PHONE.y + 180, moveAside), scale: mix(1, 0.72, moveAside) }, ...layers);
  return [background(), caption(text, localS), phoneNode, notificationCard(shotNamed(shots, "notifications"), localS - 5.3)];
}

/** The real in-app notification, cropped and enlarged, sliding in from the right. @param {import("./manifest.mjs").Shot} shot @param {number} localS */
function notificationCard(shot, localS) {
  if (localS < 0) return null;
  const box = { ...shot.boxes.newest, width: Math.round(shot.boxes.newest.width * NOTIFICATION_TEXT_SHARE) };
  const slide = easeOutCubic(progressBetween(localS, 0, 0.4));
  const zoom = NOTIFICATION_WIDTH_PX / box.width;
  const badge = h("div", { position: "absolute", right: "-22px", top: "-22px", width: "64px", height: "64px", borderRadius: "32px", background: "#dc2626", color: COLORS.white, fontWeight: "800", fontSize: "34px", display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${mix(0.4, 1, easeOutCubic(progressBetween(localS, 0.35, 0.6)))})` }, "1");
  const enlarged = h("div", { position: "absolute", left: "0", top: "0", width: `${box.width}px`, height: `${box.height}px`, transformOrigin: "0 0", transform: `scale(${zoom})` }, cropAt(shot, box));
  const content = h("div", { position: "relative", width: `${box.width * zoom}px`, height: `${box.height * zoom}px`, overflow: "hidden", borderRadius: "28px" }, enlarged);
  return h("div", {
    position: "absolute", left: `${mix(1080, 1080 - NOTIFICATION_WIDTH_PX - 60, slide)}px`, top: "1180px", borderRadius: "28px", background: COLORS.white,
    border: `3px solid ${COLORS.teal}`, boxShadow: "0 30px 80px rgba(21, 59, 83, 0.3)",
  }, content, badge);
}

/** A crop of a screenshot placed at 0,0 (for enlarging on its own). @param {import("./manifest.mjs").Shot} shot @param {import("./manifest.mjs").Box} box */
function cropAt(shot, box) {
  const part = crop(shot, box);
  part.style.left = "0";
  part.style.top = "0";
  return part;
}

/** @param {SceneInput} input */
function montage({ shots, localS, durationS, caption: text }) {
  const cutStarts = acceleratingCutStarts({ durationS, firstCutS: 0.55, lastCutS: 0.22 });
  const index = cutIndexAt(cutStarts, localS);
  const shot = shotNamed(shots, MONTAGE_SHOTS[index % MONTAGE_SHOTS.length]);
  const cutEndS = cutStarts[index + 1] ?? durationS;
  const zoom = mix(1, 1.06, progressBetween(localS, cutStarts[index], cutEndS));
  return [background(), caption(text, localS), screenCard(shotLayer(shot, transformFor(shot, CARD_WINDOW, { box: null, zoom })))];
}

/** @param {SceneInput} input */
function outro({ localS, caption: text }) {
  const [offer, action] = text.split(" · ");
  const logoIn = easeOutCubic(progressBetween(localS, 0, 0.45));
  const offerIn = easeOutCubic(progressBetween(localS, 0.45, 0.8));
  const actionIn = easeOutCubic(progressBetween(localS, 0.75, 1.1));
  const brand = h("div", { display: "flex", alignItems: "center", gap: "34px", opacity: String(logoIn), transform: `scale(${mix(0.85, 1, logoIn)})` },
    logoMark(170), h("span", { fontFamily: DISPLAY_FONT, fontWeight: "800", fontSize: "112px", letterSpacing: "0.14em", color: COLORS.navy }, "MEDORA"));
  const offerLine = h("div", { marginTop: "110px", fontFamily: DISPLAY_FONT, fontWeight: "800", fontSize: "74px", color: COLORS.ink, opacity: String(offerIn), transform: `translateY(${(1 - offerIn) * 30}px)` }, offer);
  const button = h("div", { marginTop: "56px", padding: "34px 80px", borderRadius: "999px", background: COLORS.tealInk, color: COLORS.white, fontFamily: DISPLAY_FONT, fontWeight: "800", fontSize: "64px", opacity: String(actionIn), transform: `translateY(${(1 - actionIn) * 30}px)`, boxShadow: "0 24px 60px rgba(29, 116, 106, 0.35)" }, action);
  return [background(), h("div", { position: "absolute", inset: "0", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }, brand, offerLine, button)];
}

/** @type {Record<string, (input: SceneInput) => (Node | null)[]>} */
export const SCENE_RENDERERS = { hook, dictation, odontogram, plan, calendar, followUp, finance, site, montage, outro };
