import { test } from "node:test";
import assert from "node:assert/strict";
import { END_CARD_S, SCENE_FADE_S, buildTimeline, cameraFor, storyFrame } from "../src/story-timeline.mjs";

const VIEW = { width: 1600, height: 1000 };
const steps = [
  { file: "1.png", scene: "chart", hold: 1 },
  { file: "2.png", scene: "chart", hold: 1, cursor: { x: 100, y: 100 }, click: true },
  { file: "3.png", scene: "chart", hold: 1, cursor: { x: 500, y: 300 } },
  { file: "4.png", scene: "plan", hold: 2 },
];

test("steps follow one another and a new scene waits for the fade", () => {
  const { segments, duration } = buildTimeline(steps, VIEW);
  assert.deepEqual(segments.map((s) => s.start), [0, 1, 2, 3 + SCENE_FADE_S]);
  assert.equal(duration, 5 + SCENE_FADE_S * 2 + END_CARD_S);
});

test("the cursor travels from the previous target to the new one", () => {
  const timeline = buildTimeline(steps, VIEW);
  assert.deepEqual(storyFrame(timeline, 2).cursor, { x: 100, y: 100 });
  assert.deepEqual(storyFrame(timeline, 2.9).cursor, { x: 500, y: 300 });
});

test("a click ripples only at the end of its step", () => {
  const timeline = buildTimeline(steps, VIEW);
  assert.equal(storyFrame(timeline, 1.1).click, 0);
  assert.ok(storyFrame(timeline, 1.99).click > 0.9);
});

test("the camera zooms in on work, closer on details, and never on the phone", () => {
  assert.equal(cameraFor({ file: "", scene: "chart", hold: 1 }, VIEW).s, 1);
  assert.ok(cameraFor({ file: "", scene: "chart", hold: 1, cursor: { x: 1, y: 1 } }, VIEW).s > 1);
  assert.ok(cameraFor({ file: "", scene: "chart", hold: 1, cameraOn: { x: 1, y: 1 } }, VIEW).s > cameraFor({ file: "", scene: "chart", hold: 1, cursor: { x: 1, y: 1 } }, VIEW).s);
  assert.equal(cameraFor({ file: "", scene: "site", device: "phone", hold: 1, cursor: { x: 1, y: 1 } }, VIEW).s, 1);
});

test("the closing card fades in after the last step", () => {
  const timeline = buildTimeline(steps, VIEW);
  assert.equal(storyFrame(timeline, 1).endCard, 0);
  assert.equal(storyFrame(timeline, timeline.duration - 0.01).endCard, 1);
});

test("after a click the camera shows the whole screen, and zooms stay clear of the edges", () => {
  assert.equal(cameraFor({ file: "", scene: "chart", hold: 1, cursor: { x: 1, y: 1 }, result: true }, VIEW).s, 1);
  const corner = cameraFor({ file: "", scene: "chart", hold: 1, cursor: { x: 1590, y: 10 } }, VIEW);
  assert.ok(corner.x <= 1600 * 0.7 && corner.y >= 1000 * 0.3);
});
