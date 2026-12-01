// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { frameFileName, parseRenderArgs } from "../src/render-options.mjs";
import { contentTypeFor, resolveStaticPath } from "../src/static-files.mjs";

const ROOT = "/work/video";

test("renders a draft by default", () => {
  assert.deepEqual(parseRenderArgs([]), { mode: "draft", fps: 15, pixelScale: 0.5, frames: null });
});

test("renders the final format at 30 fps and full size", () => {
  assert.deepEqual(parseRenderArgs(["final"]), { mode: "final", fps: 30, pixelScale: 1, frames: null });
});

test("renders only the listed frames, sorted and without repeats", () => {
  assert.deepEqual(parseRenderArgs(["draft", "--frames=90, 0,45,0"]).frames, [0, 45, 90]);
});

test("refuses an unknown mode or option", () => {
  assert.throws(() => parseRenderArgs(["preview"]), /Unknown render mode "preview"/);
  assert.throws(() => parseRenderArgs(["draft", "--fps=60"]), /Unknown option "--fps=60"/);
});

test("refuses frames outside the reel or that are not numbers", () => {
  assert.throws(() => parseRenderArgs(["draft", "--frames=570"]), /not between 0 and 569 at 15 fps/);
  assert.throws(() => parseRenderArgs(["final", "--frames=-1"]), /not between 0 and 1139/);
  assert.throws(() => parseRenderArgs(["draft", "--frames=a"]), /not between/);
  assert.throws(() => parseRenderArgs(["draft", "--frames="]), /not between/);
});

test("names frames so they sort in order", () => {
  assert.equal(frameFileName(0), "frame-00000.png");
  assert.equal(frameFileName(1139), "frame-01139.png");
});

test("serves files inside the video folder", () => {
  assert.equal(resolveStaticPath(ROOT, "/captures/chart.png"), "/work/video/captures/chart.png");
  assert.equal(resolveStaticPath(ROOT, "/src/composition.mjs?v=1"), "/work/video/src/composition.mjs");
  assert.equal(resolveStaticPath(ROOT, "/"), "/work/video/composition.html");
});

test("refuses paths that leave the video folder", () => {
  assert.equal(resolveStaticPath(ROOT, "/../.env"), null);
  assert.equal(resolveStaticPath(ROOT, "/%2e%2e/%2e%2e/etc/passwd"), null);
  assert.equal(resolveStaticPath(ROOT, "/../video-other/x.png"), null);
});

test("refuses file types it does not serve and malformed paths", () => {
  assert.equal(resolveStaticPath(ROOT, "/README.md"), null);
  assert.equal(resolveStaticPath(ROOT, "/captures/dictation.wav"), null);
  assert.equal(resolveStaticPath(ROOT, "/%E0%A4%A"), null);
});

test("gives each served file its content type", () => {
  assert.equal(contentTypeFor("/a/composition.html"), "text/html; charset=utf-8");
  assert.equal(contentTypeFor("/a/b.woff2"), "font/woff2");
  assert.throws(() => contentTypeFor("/a/b.wav"), /No content type/);
});
