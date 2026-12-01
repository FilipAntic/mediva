// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const WOFF2_SIGNATURE = "wOF2";
const REQUIRED_FONT_FILES = [
  "manrope-latin.woff2",
  "manrope-latin-ext.woff2",
  "inter-latin.woff2",
  "inter-latin-ext.woff2",
];

for (const fileName of REQUIRED_FONT_FILES) {
  test(`bundles ${fileName} as a WOFF2 font`, async () => {
    const fontBytes = await readFile(new URL(`../fonts/${fileName}`, import.meta.url));

    const signature = fontBytes.subarray(0, WOFF2_SIGNATURE.length).toString("latin1");

    assert.equal(signature, WOFF2_SIGNATURE);
  });
}
