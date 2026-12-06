import { test } from "node:test";
import assert from "node:assert/strict";
import { HERO_DURATION_S, HERO_FPS, heroFrameCount, heroState, track } from "../src/hero-timeline.mjs";

test("the loop's last moment matches its first, so it repeats without a jump", () => {
  assert.deepEqual(heroState(HERO_DURATION_S), heroState(0));
  const nearEnd = heroState(HERO_DURATION_S - 1 / HERO_FPS);
  assert.ok(Math.abs(nearEnd.camera.scale - 1) < 1e-9);
  assert.equal(nearEnd.screens.calendarWeek, 1);
});

test("exactly one app screen is fully visible outside cross-fades", () => {
  for (const t of [1, 5, 9]) {
    const visible = Object.values(heroState(t).screens).filter((o) => o === 1);
    assert.equal(visible.length, 1, `at ${t}s`);
  }
});

test("the dictation card and the phone appear one after the other, not together", () => {
  for (let i = 0; i < heroFrameCount(HERO_FPS); i++) {
    const { overlays } = heroState(i / HERO_FPS);
    assert.ok(!(overlays.dictation > 0.5 && overlays.phone > 0.5), `frame ${i}`);
  }
});

test("tracks hold their ends and ease between keys", () => {
  const keys = /** @type {[number, number][]} */ ([[1, 0], [3, 10]]);
  assert.equal(track(0, keys), 0);
  assert.equal(track(5, keys), 10);
  assert.equal(track(2, keys), 5);
  assert.ok(track(1.5, keys) < 2.5);
});

test("450 frames at 30 fps", () => {
  assert.equal(heroFrameCount(30), 450);
});
