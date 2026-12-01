// @ts-check
/**
 * Scene "Vi pričate. MEDORA piše." in the bold style: one big thing per moment.
 * Part 1 (navy): a large mic, a full-width waveform and the real transcript typing in large text.
 * Part 2 (white, revealed by a circle growing from the mic): the real AI-filled note values, one field at a time.
 * All text comes from the captured dictation run (captures/manifest.json).
 */
import { formatSerbianDate } from "./dates.mjs";
import { COLORS, DISPLAY_FONT, h, micIcon, shotNamed } from "./stage.mjs";
import { easeInOutCubic, easeOutCubic, mix, progressBetween, typedText } from "./timeline.mjs";

/** @typedef {import("./scenes.mjs").SceneInput} SceneInput */

const MIC_CENTER = { x: 540, y: 760 };
const REVEAL_START_S = 2.15;
const REVEAL_END_S = 2.55;
const WAVEFORM_BARS = 40;
/** Field keys from the capture and the labels the app shows for them. */
const FIELDS = [
  { key: "complaint", label: "Razlog dolaska / tegobe" },
  { key: "findings", label: "Klinički nalaz" },
  { key: "diagnosis", label: "Dijagnoza" },
  { key: "treatment", label: "Urađeno" },
];
const FIELD_START_S = 2.65;
const FIELD_STEP_S = 0.55;
const FIELD_TYPING_S = 0.4;

/**
 * Splits the caption into its two sentences: "Vi pričate." and "MEDORA piše.".
 * @param {string} caption
 * @returns {[string, string]}
 */
function captionParts(caption) {
  const [speak, write = ""] = caption.split(/(?<=\.)\s+/);
  return [speak, write];
}

/**
 * Words popping in one after another.
 * @param {string} text
 * @param {number} localS
 * @param {{ startS: number, color: string, highlight?: { word: string, color: string } }} options
 */
function kineticLine(text, localS, { startS, color, highlight }) {
  const words = text.split(" ").map((word, index) => {
    const pop = easeOutCubic(progressBetween(localS, startS + index * 0.12, startS + index * 0.12 + 0.3));
    const wordColor = highlight && word === highlight.word ? highlight.color : color;
    return h("span", { display: "inline-block", marginRight: "0.25em", color: wordColor, opacity: String(pop), transform: `translateY(${(1 - pop) * 50}px) scale(${mix(0.85, 1, pop)})` }, word);
  });
  return h("div", { position: "absolute", left: "60px", right: "60px", top: "190px", textAlign: "center", fontFamily: DISPLAY_FONT, fontWeight: "800", fontSize: "124px", lineHeight: "1.05", letterSpacing: "-0.03em" }, ...words);
}

/** The pulsing mic with rings. @param {number} localS */
function bigMic(localS) {
  const rings = [0, 0.45, 0.9].map((offsetS) => {
    const phase = ((localS + offsetS) % 1.35) / 1.35;
    const size = mix(260, 520, phase);
    return h("div", { position: "absolute", left: `${MIC_CENTER.x - size / 2}px`, top: `${MIC_CENTER.y - size / 2}px`, width: `${size}px`, height: `${size}px`, borderRadius: "50%", border: `4px solid ${COLORS.teal300}`, opacity: String(0.6 * (1 - phase)) });
  });
  const button = h("div", { position: "absolute", left: `${MIC_CENTER.x - 130}px`, top: `${MIC_CENTER.y - 130}px`, width: "260px", height: "260px", borderRadius: "50%", background: COLORS.teal, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 30px 80px rgba(56, 166, 154, 0.45)" }, micIcon(130));
  return [...rings, button];
}

/** A full-width waveform driven by time (deterministic). @param {number} localS */
function waveform(localS) {
  const bars = Array.from({ length: WAVEFORM_BARS }, (_, index) => {
    const level = Math.abs(Math.sin(localS * 8.5 + index * 0.55) * Math.sin(localS * 2.7 + index * 1.7));
    return h("div", { width: "12px", height: `${18 + 150 * level}px`, borderRadius: "6px", background: index % 3 === 0 ? COLORS.teal300 : "rgba(232, 241, 244, 0.85)" });
  });
  return h("div", { position: "absolute", left: "70px", right: "70px", top: "1010px", height: "170px", display: "flex", alignItems: "center", justifyContent: "space-between" }, ...bars);
}

/** The real transcript typing in; the box keeps the newest lines in view. @param {string} transcript @param {number} localS */
function liveTranscript(transcript, localS) {
  const typed = typedText(transcript, progressBetween(localS, 0.3, REVEAL_START_S));
  const fadeTop = "linear-gradient(to bottom, transparent 0, #000 140px)";
  return h("div", { position: "absolute", left: "80px", right: "80px", top: "1260px", height: "400px", overflow: "hidden", display: "flex", flexDirection: "column", justifyContent: "flex-end", maskImage: fadeTop, webkitMaskImage: fadeTop },
    h("div", { fontSize: "58px", lineHeight: "1.32", fontWeight: "500", color: COLORS.white }, typed, h("span", { color: COLORS.teal300 }, "▍")));
}

/** @param {SceneInput} input @param {string} speakLine */
function listeningPart({ shots, localS }, speakLine) {
  const transcript = shotNamed(shots, "dictation-filled").texts.transcript ?? "";
  return [
    h("div", { position: "absolute", inset: "0", background: `radial-gradient(900px 700px at 50% 40%, #1e4d69, ${COLORS.navy} 60%, #0c2436)` }),
    kineticLine(speakLine, localS, { startS: 0, color: COLORS.white }),
    ...bigMic(localS), waveform(localS), liveTranscript(transcript, localS),
  ];
}

/**
 * One note field: the app's label, the AI-filled value typing in, and the "AI predlog" chip.
 * @param {{ label: string, value: string, appearS: number, isActive: boolean }} field
 * @param {number} localS
 */
function fieldCard({ label, value, appearS, isActive }, localS) {
  const appear = easeOutCubic(progressBetween(localS, appearS, appearS + 0.3));
  const typed = typedText(value, progressBetween(localS, appearS + 0.1, appearS + 0.1 + FIELD_TYPING_S));
  const chip = h("span", { display: "inline-block", marginTop: "14px", padding: "8px 20px", borderRadius: "999px", background: COLORS.teal50, color: COLORS.tealInk, fontSize: "32px", fontWeight: "700" }, "✦ AI predlog iz diktata");
  const box = h("div", { marginTop: "10px", padding: "22px 30px", borderRadius: "26px", background: COLORS.white, border: `4px solid ${isActive ? COLORS.teal : COLORS.line}`, boxShadow: isActive ? "0 0 0 10px rgba(56, 166, 154, 0.16), 0 24px 60px rgba(21, 59, 83, 0.14)" : "0 10px 30px rgba(21, 59, 83, 0.06)", fontSize: "46px", lineHeight: "1.25", fontWeight: "500", color: COLORS.ink, minHeight: "104px" }, typed);
  return h("div", { opacity: String(appear), transform: `translateY(${(1 - appear) * 60}px)`, marginBottom: "30px" },
    h("div", { fontSize: "38px", fontWeight: "700", color: COLORS.muted }, label), box, appear >= 1 && typed === value ? chip : null);
}

/** @param {SceneInput} input @param {string} writeLine */
function writingPart({ shots, localS }, writeLine) {
  const texts = shotNamed(shots, "dictation-filled").texts;
  const activeIndex = Math.min(FIELDS.length - 1, Math.max(0, Math.floor((localS - FIELD_START_S) / FIELD_STEP_S)));
  const cards = FIELDS.map(({ key, label }, index) => fieldCard({ label, value: texts[key] ?? "", appearS: FIELD_START_S + index * FIELD_STEP_S, isActive: index === activeIndex }, localS));
  const followUpAt = FIELD_START_S + FIELDS.length * FIELD_STEP_S;
  const followUpIn = easeOutCubic(progressBetween(localS, followUpAt, followUpAt + 0.3));
  const followUp = texts.followUpDate
    ? h("div", { alignSelf: "flex-start", padding: "18px 34px", borderRadius: "999px", background: COLORS.navy, color: COLORS.white, fontSize: "40px", fontWeight: "700", opacity: String(followUpIn), transform: `scale(${mix(0.8, 1, followUpIn)})` }, `Kontrola: ${formatSerbianDate(texts.followUpDate)}`)
    : null;
  const [brand] = writeLine.split(" ");
  return [
    h("div", { position: "absolute", inset: "0", background: `radial-gradient(1100px 800px at 90% 0%, ${COLORS.teal50}, ${COLORS.white} 60%)` }),
    kineticLine(writeLine, localS - REVEAL_END_S + 0.25, { startS: 0, color: COLORS.navy, highlight: { word: brand, color: COLORS.tealInk } }),
    h("div", { position: "absolute", left: "70px", right: "70px", top: "470px", display: "flex", flexDirection: "column" }, ...cards, followUp),
  ];
}

/**
 * @param {SceneInput} input
 * @returns {(Node | null)[]}
 */
export function dictation(input) {
  const [speakLine, writeLine] = captionParts(input.caption);
  const { localS } = input;
  if (localS < REVEAL_START_S) return listeningPart(input, speakLine);
  const reveal = easeInOutCubic(progressBetween(localS, REVEAL_START_S, REVEAL_END_S));
  const radius = mix(130, 2300, reveal);
  const writing = h("div", { position: "absolute", inset: "0", clipPath: `circle(${radius}px at ${MIC_CENTER.x}px ${MIC_CENTER.y}px)` }, ...writingPart(input, writeLine));
  return reveal < 1 ? [...listeningPart(input, speakLine), writing] : [writing];
}
