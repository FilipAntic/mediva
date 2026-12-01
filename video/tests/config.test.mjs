// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { APP_URL, CAPTURE_GROUPS, SITE_URL, assertLocalUrl, parseCaptureArgs, readDemoPassword } from "../src/config.mjs";

test("accepts the configured app and site addresses", () => {
  assert.doesNotThrow(() => assertLocalUrl(APP_URL));
  assert.doesNotThrow(() => assertLocalUrl(SITE_URL));
});

test("accepts localhost and subdomains of localhost", () => {
  assert.doesNotThrow(() => assertLocalUrl("http://localhost:3100/login"));
  assert.doesNotThrow(() => assertLocalUrl("http://belarada.localhost:3200/"));
});

test("refuses a production address", () => {
  assert.throws(() => assertLocalUrl("https://medora-five-chi.vercel.app/"), /non-local address \(host medora-five-chi\.vercel\.app\)/);
});

test("refuses a host that only looks local", () => {
  assert.throws(() => assertLocalUrl("http://localhost.example.com/"), /non-local/);
  assert.throws(() => assertLocalUrl("http://127.0.0.1.nip.io/"), /non-local/);
});

test("refuses an invalid address", () => {
  assert.throws(() => assertLocalUrl("not a url"));
});

test("reads the demo password from the environment", () => {
  assert.equal(readDemoPassword({ SEED_DEFAULT_PASSWORD: "local-demo" }), "local-demo");
});

test("fails fast when the demo password is missing or empty", () => {
  assert.throws(() => readDemoPassword({}), /Set SEED_DEFAULT_PASSWORD/);
  assert.throws(() => readDemoPassword({ SEED_DEFAULT_PASSWORD: "" }), /Set SEED_DEFAULT_PASSWORD/);
});

test("captures every group when no option is given", () => {
  assert.deepEqual(parseCaptureArgs([]), [...CAPTURE_GROUPS]);
});

test("captures only the requested groups, in capture order", () => {
  assert.deepEqual(parseCaptureArgs(["--only=site, karton"]), ["karton", "site"]);
});

test("refuses unknown groups, empty lists and unknown options", () => {
  assert.throws(() => parseCaptureArgs(["--only=dictaton"]), /Unknown capture group "dictaton"/);
  assert.throws(() => parseCaptureArgs(["--only="]), /Unknown capture group/);
  assert.throws(() => parseCaptureArgs(["--all"]), /Unknown option "--all"/);
});
