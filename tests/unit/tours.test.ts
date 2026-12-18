import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BUBBLE_GAP_PX, bubblePosition } from "@/lib/guide/bubble-position";
import { shouldStartTour, TOURS, type Tour } from "@/lib/guide/tours";

const tour: Tour = { key: "tour.example", introducedOn: "2031-03-10", steps: [] };
const newMember = { isEnabled: true, hasSeen: false, hasRestarted: false, memberSince: new Date("2031-03-10T00:00:00.000Z") };

describe("starting a tour", () => {
  it("starts for a member who joined on the day it was introduced or later", () => {
    expect(shouldStartTour(tour, newMember)).toBe(true);
  });

  it.each([
    ["joined earlier", { memberSince: new Date("2031-03-09T23:59:59.999Z") }],
    ["has seen it", { hasSeen: true }],
    ["switched tours off", { isEnabled: false }],
  ])("does not start for a member who %s", (_reason, difference) => {
    expect(shouldStartTour(tour, { ...newMember, ...difference })).toBe(false);
  });
});

describe("restarting the tours", () => {
  const longTimeMember = { ...newMember, hasRestarted: true, memberSince: new Date("2030-01-01T00:00:00.000Z") };

  it("starts them for a long-time member, until seen or switched off", () => {
    expect(shouldStartTour(tour, longTimeMember)).toBe(true);
    expect(shouldStartTour(tour, { ...longTimeMember, hasSeen: true })).toBe(false);
    expect(shouldStartTour(tour, { ...longTimeMember, isEnabled: false })).toBe(false);
  });
});

describe("the tours", () => {
  it("have unique, storable keys", () => {
    expect(new Set(TOURS.map((each) => each.key)).size).toBe(TOURS.length);
    for (const { key } of TOURS) expect(key).toMatch(/^tour\.[a-z0-9_-]+$/);
  });

  it("point only at elements that exist in the app", () => {
    const sourceDir = join(__dirname, "../../src");
    const source = readdirSync(sourceDir, { recursive: true, encoding: "utf8" })
      .filter((path) => path.endsWith(".tsx"))
      .map((path) => readFileSync(join(sourceDir, path), "utf8"))
      .join("\n");
    for (const { target } of TOURS.flatMap((each) => each.steps)) expect(source).toMatch(new RegExp(`data-tour=.*"${target}"`));
  });
});

describe("bubble position", () => {
  const bubble = { width: 320, height: 150 };
  const viewport = { width: 1280, height: 800 };

  it("goes below the element when there is room", () => {
    expect(bubblePosition({ top: 100, left: 300, width: 200, height: 40 }, bubble, viewport)).toEqual({ top: 140 + BUBBLE_GAP_PX, left: 300 });
  });

  it("goes above an element at the bottom of the screen", () => {
    expect(bubblePosition({ top: 740, left: 20, width: 200, height: 40 }, bubble, viewport)).toEqual({ top: 740 - 150 - BUBBLE_GAP_PX, left: 20 });
  });

  it("goes beside an element that fills the height of the screen", () => {
    expect(bubblePosition({ top: 0, left: 0, width: 240, height: 800 }, bubble, viewport)).toEqual({ top: BUBBLE_GAP_PX, left: 240 + BUBBLE_GAP_PX });
  });

  it("stays inside the screen near the right edge and on a phone", () => {
    expect(bubblePosition({ top: 100, left: 1200, width: 60, height: 40 }, bubble, viewport).left).toBe(1280 - 320 - BUBBLE_GAP_PX);
    expect(bubblePosition({ top: 100, left: 300, width: 60, height: 40 }, bubble, { width: 340, height: 700 }).left).toBe(BUBBLE_GAP_PX);
  });
});
