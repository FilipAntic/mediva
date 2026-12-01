// @ts-check
/** Date-only values as the app shows them. Pure. */

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * "2027-05-28" (a date input's value, no time zone) → "28.05.2027." (Serbian format used in the app).
 * @param {string} isoDate
 * @returns {string}
 */
export function formatSerbianDate(isoDate) {
  const match = ISO_DATE_PATTERN.exec(isoDate);
  if (!match) throw new Error(`"${isoDate}" is not a date in YYYY-MM-DD form.`);
  const [, year, month, day] = match;
  return `${day}.${month}.${year}.`;
}
