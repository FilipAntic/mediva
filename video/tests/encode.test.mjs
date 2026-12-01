// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildFfmpegArgs } from "../src/encode-options.mjs";

/** @param {string[]} args @param {string} flag */
function valueAfter(args, flag) {
  return args[args.indexOf(flag) + 1];
}

test("encodes the final reel as H.264, yuv420p, 30 fps, with fast start", () => {
  const args = buildFfmpegArgs({ framesDir: "/v/frames/final", fps: 30, outFile: "/v/out/reel.mp4", mode: "final" });

  assert.equal(valueAfter(args, "-i"), "/v/frames/final/frame-%05d.png");
  assert.equal(valueAfter(args, "-c:v"), "libx264");
  assert.equal(valueAfter(args, "-pix_fmt"), "yuv420p");
  assert.equal(valueAfter(args, "-framerate"), "30");
  assert.equal(valueAfter(args, "-r"), "30");
  assert.equal(valueAfter(args, "-movflags"), "+faststart");
  assert.equal(valueAfter(args, "-crf"), "18");
  assert.equal(args.at(-1), "/v/out/reel.mp4");
});

test("encodes the draft faster at lower quality", () => {
  const args = buildFfmpegArgs({ framesDir: "/v/frames/draft", fps: 15, outFile: "/v/out/reel-draft.mp4", mode: "draft" });

  assert.equal(valueAfter(args, "-crf"), "26");
  assert.equal(valueAfter(args, "-preset"), "veryfast");
  assert.equal(valueAfter(args, "-framerate"), "15");
});

test("refuses an unknown mode", () => {
  // @ts-expect-error: testing input from the command line
  assert.throws(() => buildFfmpegArgs({ framesDir: "/f", fps: 30, outFile: "/o.mp4", mode: "preview" }), /Unknown encode mode "preview"/);
});
