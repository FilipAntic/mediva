// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DURATION_S, SCENES, acceleratingCutStarts, cutIndexAt, easeInOutCubic, easeOutCubic, frameCount, frameTimeS,
  keyframeAt, progressBetween, sceneAt, typedText,
} from "../src/timeline.mjs";

test("scenes cover the whole reel without gaps or overlaps", () => {
  assert.equal(SCENES[0].startS, 0);
  assert.equal(SCENES.at(-1)?.endS, DURATION_S);
  for (let index = 1; index < SCENES.length; index += 1) assert.equal(SCENES[index].startS, SCENES[index - 1].endS);
});

test("finds the scene and the time since it started", () => {
  const { scene, localS } = sceneAt(8.5);

  assert.equal(scene.id, "odontogram");
  assert.equal(localS, 1.5);
});

test("a scene boundary belongs to the next scene", () => {
  assert.equal(sceneAt(0).scene.id, "hook");
  assert.equal(sceneAt(1.5).scene.id, "dictation");
  assert.equal(sceneAt(DURATION_S - 0.001).scene.id, "outro");
});

test("refuses a time outside the reel", () => {
  assert.throws(() => sceneAt(DURATION_S), /outside the reel/);
  assert.throws(() => sceneAt(-0.1), /outside the reel/);
});

test("counts frames for the final and the draft frame rate", () => {
  assert.equal(frameCount(30), 1140);
  assert.equal(frameCount(15), 570);
});

test("refuses an invalid frame rate", () => {
  assert.throws(() => frameCount(0), /positive whole number/);
  assert.throws(() => frameCount(29.97), /positive whole number/);
});

test("turns a frame number into a time", () => {
  assert.equal(frameTimeS(0, 30), 0);
  assert.equal(frameTimeS(45, 30), 1.5);
  assert.equal(frameTimeS(1139, 30), 1139 / 30);
});

test("refuses a frame past the end", () => {
  assert.throws(() => frameTimeS(1140, 30), /outside the reel \(0–1139 at 30 fps\)/);
  assert.throws(() => frameTimeS(-1, 30), /outside the reel/);
});

test("progress is clamped to 0–1 around the animation", () => {
  assert.equal(progressBetween(0.5, 1, 2), 0);
  assert.equal(progressBetween(1.25, 1, 2), 0.25);
  assert.equal(progressBetween(3, 1, 2), 1);
});

test("refuses an animation that ends before it starts", () => {
  assert.throws(() => progressBetween(1, 2, 2), /must end after it starts/);
});

test("easing starts at 0, ends at 1 and stays in range", () => {
  for (const ease of [easeOutCubic, easeInOutCubic]) {
    assert.equal(ease(0), 0);
    assert.equal(ease(1), 1);
    assert.equal(ease(-1), 0);
    assert.equal(ease(2), 1);
  }
  assert.equal(easeInOutCubic(0.5), 0.5);
});

test("types whole characters, including Serbian letters", () => {
  assert.equal(typedText("Još pišete", 0), "");
  assert.equal(typedText("Još pišete", 0.3), "Još");
  assert.equal(typedText("Još pišete", 1), "Još pišete");
  assert.equal(typedText("", 0.5), "");
});

test("moves from the previous keyframe to the current one", () => {
  const keyframes = [{ atS: 0, value: "overview" }, { atS: 1, value: "tooth 46" }, { atS: 2, value: "tooth 16" }];

  assert.deepEqual(keyframeAt(keyframes, 0.5, 0.4), { from: "overview", to: "overview", progress: 1 });
  assert.deepEqual(keyframeAt(keyframes, 1.2, 0.4), { from: "overview", to: "tooth 46", progress: 0.5 });
  assert.deepEqual(keyframeAt(keyframes, 5, 0.4), { from: "tooth 46", to: "tooth 16", progress: 1 });
});

test("before the first keyframe it holds the first value", () => {
  assert.deepEqual(keyframeAt([{ atS: 1, value: "a" }], 0, 0.5), { from: "a", to: "a", progress: 0 });
});

test("refuses an empty keyframe list", () => {
  assert.throws(() => keyframeAt([], 0, 0.5), /At least one keyframe/);
});

test("montage cuts start at 0, get shorter and fill the montage exactly", () => {
  const starts = acceleratingCutStarts({ durationS: 4, firstCutS: 0.6, lastCutS: 0.2 });
  const durations = starts.map((startS, index) => (starts[index + 1] ?? 4) - startS);

  assert.equal(starts[0], 0);
  assert.equal(starts.length, 10);
  for (let index = 1; index < durations.length; index += 1) assert.ok(durations[index] < durations[index - 1]);
  assert.ok(Math.abs(durations.reduce((sum, duration) => sum + duration, 0) - 4) < 1e-9);
});

test("refuses montage durations that are not positive", () => {
  assert.throws(() => acceleratingCutStarts({ durationS: 4, firstCutS: 0, lastCutS: 0.2 }), /must be positive/);
});

test("finds the montage cut on screen", () => {
  const starts = [0, 0.5, 0.9];

  assert.equal(cutIndexAt(starts, 0), 0);
  assert.equal(cutIndexAt(starts, 0.5), 1);
  assert.equal(cutIndexAt(starts, 3), 2);
});
