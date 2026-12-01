// @ts-check
/** RSD amounts shown in the reel, as integer para (1 RSD = 100 para). Parsing, formatting and count-ups. Pure. */

const PARA_PER_DINAR = 100;
/** "20.500,00 RSD" as the app shows it: dots group thousands, a comma before two decimals. */
const RSD_AMOUNT_PATTERN = /(-?\d{1,3}(?:\.\d{3})*),(\d{2})\s*RSD/;

/**
 * Finds the first RSD amount in a text from the app and returns it in para.
 * @param {string} text
 * @returns {number}
 */
export function parseRsdPara(text) {
  const match = RSD_AMOUNT_PATTERN.exec(text);
  if (!match) throw new Error(`No RSD amount found in "${text}".`);
  const [, dinarsText, paraText] = match;
  const isNegative = dinarsText.startsWith("-");
  const dinars = Number(dinarsText.replace(/[-.]/g, ""));
  const para = dinars * PARA_PER_DINAR + Number(paraText);
  return isNegative ? -para : para;
}

/**
 * Formats para the way the app does: "20.500,00 RSD".
 * @param {number} para
 * @returns {string}
 */
export function formatRsd(para) {
  if (!Number.isSafeInteger(para)) throw new Error(`Amount must be a whole number of para, got ${para}.`);
  const sign = para < 0 ? "-" : "";
  const absolutePara = Math.abs(para);
  const dinars = Math.floor(absolutePara / PARA_PER_DINAR);
  const paraPart = String(absolutePara % PARA_PER_DINAR).padStart(2, "0");
  const groupedDinars = String(dinars).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${sign}${groupedDinars},${paraPart} RSD`;
}

/**
 * The amount shown while counting up to the target. In between it is rounded to whole dinars (the one rounding
 * rule for count-ups); at the end it is exactly the target.
 * @param {number} targetPara
 * @param {number} easedProgress 0–1
 * @returns {number}
 */
export function countUpPara(targetPara, easedProgress) {
  if (easedProgress >= 1) return targetPara;
  if (easedProgress <= 0) return 0;
  return Math.round((targetPara * easedProgress) / PARA_PER_DINAR) * PARA_PER_DINAR;
}
