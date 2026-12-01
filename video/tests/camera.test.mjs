// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { focusTransform, mixTransforms } from "../src/camera.mjs";

const WINDOW = { width: 900, height: 1200 };
const CONTENT = { width: 720, height: 1280 };

test("without a box the content fits the window width and stays at the top", () => {
  assert.deepEqual(focusTransform({ window: WINDOW, content: CONTENT, focus: { box: null, zoom: 1 } }), { scale: 1.25, translateX: 0, translateY: 0 });
});

test("zooming centres the box in the window", () => {
  const box = { x: 300, y: 600, width: 120, height: 80 };

  const transform = focusTransform({ window: WINDOW, content: CONTENT, focus: { box, zoom: 2 } });

  assert.equal(transform.scale, 2.5);
  assert.equal(transform.translateX, 450 - 360 * 2.5);
  assert.equal(transform.translateY, 600 - 640 * 2.5);
});

test("a box near the edge does not pull empty space into view", () => {
  const corner = { x: 0, y: 0, width: 40, height: 40 };

  const transform = focusTransform({ window: WINDOW, content: CONTENT, focus: { box: corner, zoom: 2 } });

  assert.equal(transform.translateX, 0);
  assert.equal(transform.translateY, 0);
});

test("a box at the bottom keeps the content's bottom edge on the window's bottom edge", () => {
  const bottom = { x: 680, y: 1260, width: 40, height: 20 };

  const transform = focusTransform({ window: WINDOW, content: CONTENT, focus: { box: bottom, zoom: 2 } });

  assert.equal(transform.translateX, 900 - 720 * 2.5);
  assert.equal(transform.translateY, 1200 - 1280 * 2.5);
});

test("refuses to zoom out below the fitted size", () => {
  assert.throws(() => focusTransform({ window: WINDOW, content: CONTENT, focus: { box: null, zoom: 0.5 } }), /at least 1/);
});

test("mixes two transforms", () => {
  const from = { scale: 1, translateX: 0, translateY: 0 };
  const to = { scale: 3, translateX: -100, translateY: -200 };

  assert.deepEqual(mixTransforms(from, to, 0.5), { scale: 2, translateX: -50, translateY: -100 });
});
