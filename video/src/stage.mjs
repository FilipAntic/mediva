// @ts-check
/** Browser-side building blocks for one frame: elements, caption, screen card, phone, crops. No timers. */
import { focusTransform, mixTransforms } from "./camera.mjs";
import { easeOutCubic, keyframeAt, progressBetween } from "./timeline.mjs";

/** @typedef {import("./manifest.mjs").Shot} Shot */
/** @typedef {import("./manifest.mjs").Box} Box */
/** @typedef {import("./camera.mjs").Transform} Transform */
/** @typedef {{ box: string | null, zoom: number }} NamedFocus */

export const COLORS = Object.freeze({
  navy: "#153b53", teal: "#38a69a", teal300: "#5fc4b8", teal50: "#eef8f6", tealInk: "#1d746a",
  canvas: "#f6f9fa", ink: "#18313f", muted: "#566a76", line: "#dfe8ec", white: "#ffffff",
});
const DISPLAY_FONT = "Manrope, sans-serif";

/** The screen card that holds app screenshots, in frame pixels. */
export const CARD = Object.freeze({ x: 30, y: 430, width: 1020, height: 1430, radius: 44 });
/** The phone mockup for the clinic site. */
export const PHONE = Object.freeze({ width: 600, bezel: 18, radius: 76, y: 430 });
const CAMERA_MOVE_S = 0.5;
const CAPTION_IN_S = 0.35;

/**
 * Creates an element with inline styles and children (strings become text, never HTML).
 * @param {string} tag
 * @param {Partial<CSSStyleDeclaration> & Record<string, string | number>} style
 * @param {...(Node | string | null)} children
 * @returns {HTMLElement}
 */
export function h(tag, style = {}, ...children) {
  const element = document.createElement(tag);
  Object.assign(element.style, style);
  for (const child of children) if (child !== null) element.append(child);
  return element;
}

/** @param {string} name @param {Record<string, Shot>} shots */
export function shotNamed(shots, name) {
  const shot = shots[name];
  if (!shot) throw new Error(`Screen "${name}" is missing from captures/manifest.json. Run pnpm capture.`);
  return shot;
}

/** @param {Shot} shot @param {string | null} name @returns {Box | null} */
function boxNamed(shot, name) {
  if (name === null) return null;
  const box = shot.boxes[name];
  if (!box) throw new Error(`Box "${name}" is missing from screen ${shot.file}.`);
  return box;
}

/**
 * @param {Shot} shot
 * @param {{ width: number, height: number }} window
 * @param {NamedFocus} focus
 * @returns {Transform}
 */
export function transformFor(shot, window, focus) {
  return focusTransform({ window, content: shot, focus: { box: boxNamed(shot, focus.box), zoom: focus.zoom } });
}

/**
 * The camera over a screenshot, following keyframes of named boxes.
 * @param {Shot} shot
 * @param {{ width: number, height: number }} window
 * @param {import("./timeline.mjs").Keyframe<NamedFocus>[]} keyframes
 * @param {number} localS
 * @returns {Transform}
 */
export function cameraAt(shot, window, keyframes, localS) {
  const { from, to, progress } = keyframeAt(keyframes, localS, CAMERA_MOVE_S);
  return mixTransforms(transformFor(shot, window, from), transformFor(shot, window, to), progress);
}

/** Soft white-and-teal background, like the website. */
export function background() {
  return h("div", { position: "absolute", inset: "0", background: `radial-gradient(1200px 900px at 85% -10%, ${COLORS.teal50}, transparent 60%), radial-gradient(900px 900px at -10% 110%, #e8f1f4, transparent 60%), ${COLORS.canvas}` });
}

/**
 * The scene's caption at the top, sliding up as the scene starts.
 * @param {string} text
 * @param {number} localS
 */
export function caption(text, localS) {
  const progress = easeOutCubic(progressBetween(localS, 0, CAPTION_IN_S));
  return h("div", {
    position: "absolute", left: "70px", right: "70px", top: "130px", height: "260px", display: "flex", alignItems: "center", justifyContent: "center",
    textAlign: "center", fontFamily: DISPLAY_FONT, fontWeight: "800", fontSize: "76px", lineHeight: "1.08", letterSpacing: "-0.02em", color: COLORS.navy,
    opacity: String(progress), transform: `translateY(${(1 - progress) * 40}px)`,
  }, text);
}

/**
 * A screenshot placed with a camera transform (content in CSS px of the captured page).
 * @param {Shot} shot
 * @param {Transform} transform
 * @param {...(Node | null)} overlays drawn in the same coordinates as the screenshot
 */
export function shotLayer(shot, transform, ...overlays) {
  const image = h("img", { position: "absolute", left: "0", top: "0", width: `${shot.width}px`, height: `${shot.height}px` });
  image.setAttribute("src", `captures/${shot.file}`);
  return h("div", {
    position: "absolute", left: "0", top: "0", width: `${shot.width}px`, height: `${shot.height}px`, transformOrigin: "0 0",
    transform: `translate(${transform.translateX}px, ${transform.translateY}px) scale(${transform.scale})`,
  }, image, ...overlays);
}

/**
 * A part of a screenshot (box in CSS px), drawn at that box's place.
 * @param {Shot} shot
 * @param {Box} box
 * @param {Partial<CSSStyleDeclaration>} style
 */
export function crop(shot, box, style = {}) {
  const image = h("img", { position: "absolute", left: `${-box.x}px`, top: `${-box.y}px`, width: `${shot.width}px`, height: `${shot.height}px` });
  image.setAttribute("src", `captures/${shot.file}`);
  return h("div", { position: "absolute", left: `${box.x}px`, top: `${box.y}px`, width: `${box.width}px`, height: `${box.height}px`, overflow: "hidden", ...style }, image);
}

/**
 * The white card that frames app screens.
 * @param {...(Node | null)} layers
 */
export function screenCard(...layers) {
  return h("div", {
    position: "absolute", left: `${CARD.x}px`, top: `${CARD.y}px`, width: `${CARD.width}px`, height: `${CARD.height}px`, borderRadius: `${CARD.radius}px`,
    overflow: "hidden", background: COLORS.white, border: `2px solid ${COLORS.line}`, boxShadow: "0 40px 90px rgba(21, 59, 83, 0.18)",
  }, ...layers);
}

/** Size of the phone's screen, keeping the captured phone viewport's proportions. @param {Shot} shot */
export function phoneScreenSize(shot) {
  const width = PHONE.width - 2 * PHONE.bezel;
  return { width, height: Math.round((width * shot.height) / shot.width) };
}

/**
 * A phone mockup around site screens.
 * @param {Shot} shot any site shot (for proportions)
 * @param {{ x: number, y: number, scale: number }} placement frame pixels of the phone's top-left corner
 * @param {...(Node | null)} layers
 */
export function phone(shot, placement, ...layers) {
  const screen = phoneScreenSize(shot);
  const notch = h("div", { position: "absolute", left: "50%", top: "16px", width: "150px", height: "34px", marginLeft: "-75px", borderRadius: "20px", background: "#0c2436", zIndex: "2" });
  const display = h("div", { position: "absolute", left: `${PHONE.bezel}px`, top: `${PHONE.bezel}px`, width: `${screen.width}px`, height: `${screen.height}px`, borderRadius: `${PHONE.radius - PHONE.bezel}px`, overflow: "hidden", background: COLORS.white }, ...layers, notch);
  return h("div", {
    position: "absolute", left: `${placement.x}px`, top: `${placement.y}px`, width: `${PHONE.width}px`, height: `${screen.height + 2 * PHONE.bezel}px`,
    borderRadius: `${PHONE.radius}px`, background: "#0c2436", boxShadow: "0 50px 100px rgba(12, 36, 54, 0.35)", transformOrigin: "0 0", transform: `scale(${placement.scale})`,
  }, display);
}

/**
 * A rounded ring around a box (CSS px of the screenshot), for highlighting a field or a tooth.
 * @param {Box} box
 * @param {number} opacity
 * @param {number} grow extra pixels around the box
 */
export function ring(box, opacity, grow = 6) {
  return h("div", {
    position: "absolute", left: `${box.x - grow}px`, top: `${box.y - grow}px`, width: `${box.width + 2 * grow}px`, height: `${box.height + 2 * grow}px`,
    border: `4px solid ${COLORS.teal}`, borderRadius: "14px", boxShadow: `0 0 0 8px rgba(56, 166, 154, 0.18)`, opacity: String(opacity),
  });
}

/** The MEDORA mark (same drawing as website/src/components/layout/logo.tsx). @param {number} sizePx */
export function logoMark(sizePx) {
  const holder = h("div", { width: `${sizePx}px`, height: `${sizePx}px` });
  holder.innerHTML = `<svg viewBox="0 0 32 32" width="${sizePx}" height="${sizePx}"><rect width="32" height="32" rx="9" fill="${COLORS.navy}"/><path d="M8.5 22.5V10.5L16 17.5L23.5 10.5V22.5" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="8.5" cy="10.5" r="2.1" fill="${COLORS.teal}"/><circle cx="23.5" cy="10.5" r="2.1" fill="${COLORS.teal}"/><circle cx="16" cy="17.5" r="2.1" fill="${COLORS.teal300}"/></svg>`;
  return holder;
}

/** A microphone icon. @param {number} sizePx */
export function micIcon(sizePx) {
  const holder = h("div", { width: `${sizePx}px`, height: `${sizePx}px` });
  holder.innerHTML = `<svg viewBox="0 0 24 24" width="${sizePx}" height="${sizePx}" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1"/><path d="M12 18v4"/></svg>`;
  return holder;
}

export { DISPLAY_FONT };
