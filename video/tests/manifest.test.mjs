// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { addShot, createManifest, mergeManifests, toBox } from "../src/manifest.mjs";

const SHOT = { file: "chart.png", scale: 2, width: 720, height: 1280, boxes: {}, texts: {} };

test("records the capture time in UTC", () => {
  const manifest = createManifest(new Date(Date.UTC(2026, 11, 1, 21, 30)));

  assert.deepEqual(manifest, { capturedAtUtc: "2026-12-01T21:30:00.000Z", shots: {} });
});

test("rounds a bounding box to whole pixels", () => {
  assert.deepEqual(toBox("tooth 46", { x: 10.4, y: 20.6, width: 99.5, height: 0.2 }), { x: 10, y: 21, width: 100, height: 0 });
});

test("fails with the element name when it has no bounding box", () => {
  assert.throws(() => toBox("tooth 46", null), /Element "tooth 46" has no bounding box/);
});

test("adds a shot without changing the original manifest", () => {
  const original = createManifest(new Date(0));

  const updated = addShot(original, "chart", SHOT);

  assert.deepEqual(updated.shots, { chart: SHOT });
  assert.deepEqual(original.shots, {});
});

test("refuses to add the same shot twice", () => {
  const manifest = addShot(createManifest(new Date(0)), "chart", SHOT);

  assert.throws(() => addShot(manifest, "chart", SHOT), /Shot "chart" was captured twice/);
});

test("a partial capture replaces its screens and keeps the others", () => {
  const previous = { capturedAtUtc: "2026-12-01T20:00:00.000Z", shots: { chart: SHOT, plan: SHOT } };
  const newerChart = { ...SHOT, scale: 3 };
  const fresh = { capturedAtUtc: "2026-12-01T22:00:00.000Z", shots: { chart: newerChart } };

  const merged = mergeManifests(previous, fresh);

  assert.deepEqual(merged, { capturedAtUtc: "2026-12-01T22:00:00.000Z", shots: { chart: newerChart, plan: SHOT } });
});

test("without a previous manifest the fresh one is used as is", () => {
  const fresh = { capturedAtUtc: "2026-12-01T22:00:00.000Z", shots: { chart: SHOT } };

  assert.deepEqual(mergeManifests(null, fresh), fresh);
});
