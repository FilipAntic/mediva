// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { countUpPara, formatRsd, parseRsdPara } from "../src/money.mjs";

test("parses an amount as the app shows it", () => {
  assert.equal(parseRsdPara("Ukupno (bez otkazanih)\n20.500,00 RSD"), 2_050_000);
  assert.equal(parseRsdPara("3.500,00 RSD"), 350_000);
  assert.equal(parseRsdPara("0,00 RSD"), 0);
  assert.equal(parseRsdPara("1.234.567,89 RSD"), 123_456_789);
});

test("parses an amount with a non-breaking space before RSD", () => {
  assert.equal(parseRsdPara("NAPLAĆENO\n\n10.500,00\u00a0RSD\n\n2 uplata"), 1_050_000);
});

test("parses a negative amount", () => {
  assert.equal(parseRsdPara("Rezultat -1.200,50 RSD"), -120_050);
});

test("fails when the text has no RSD amount", () => {
  assert.throws(() => parseRsdPara("Cena na upit"), /No RSD amount found in "Cena na upit"/);
  assert.throws(() => parseRsdPara(""), /No RSD amount/);
});

test("formats para the way the app does", () => {
  assert.equal(formatRsd(2_050_000), "20.500,00 RSD");
  assert.equal(formatRsd(0), "0,00 RSD");
  assert.equal(formatRsd(5), "0,05 RSD");
  assert.equal(formatRsd(123_456_789), "1.234.567,89 RSD");
  assert.equal(formatRsd(-120_050), "-1.200,50 RSD");
});

test("refuses a fractional amount of para", () => {
  assert.throws(() => formatRsd(10.5), /whole number of para/);
});

test("formatting and parsing round-trip", () => {
  for (const para of [0, 99, 100, 1_050_000, 999_999_999]) assert.equal(parseRsdPara(formatRsd(para)), para);
});

test("counts up in whole dinars and lands exactly on the target", () => {
  assert.equal(countUpPara(2_050_050, 0), 0);
  assert.equal(countUpPara(2_050_050, 0.5), 1_025_000);
  assert.equal(countUpPara(2_050_050, 1), 2_050_050);
  assert.equal(countUpPara(2_050_050, -0.2), 0);
  assert.equal(countUpPara(2_050_050, 1.3), 2_050_050);
});
