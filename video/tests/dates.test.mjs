// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { formatSerbianDate } from "../src/dates.mjs";

test("formats a date-only value the Serbian way", () => {
  assert.equal(formatSerbianDate("2027-05-28"), "28.05.2027.");
  assert.equal(formatSerbianDate("2026-01-01"), "01.01.2026.");
});

test("refuses empty or malformed dates", () => {
  assert.throws(() => formatSerbianDate(""), /not a date in YYYY-MM-DD form/);
  assert.throws(() => formatSerbianDate("28.05.2027."), /not a date/);
  assert.throws(() => formatSerbianDate("2027-05-28T10:00:00Z"), /not a date/);
});
