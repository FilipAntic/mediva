import { describe, expect, it } from "vitest";
import { summarizeYear, type OverviewAnalysis } from "@/lib/lab/overview";

const a = (over: Partial<OverviewAnalysis>): OverviewAnalysis => ({
  createdAt: new Date("2026-03-10T09:00:00Z"), locationName: "Preševo", testTypeName: "Urinokultura", price: "900.00", result: "negative", isDone: true, ...over,
});
const opts = { year: 2026, timezone: "Europe/Belgrade", now: new Date("2026-12-11T09:00:00Z") };

describe("year overview", () => {
  it("counts and values per month and lab", () => {
    const o = summarizeYear([a({}), a({ locationName: "Bujanovac", price: "650.00" }), a({ createdAt: new Date("2026-12-01T09:00:00Z") })], opts);

    expect(o.locations).toEqual(["Bujanovac", "Preševo"]);
    expect(o.months[2].countByLocation).toEqual({ Bujanovac: 1, Preševo: 1 });
    expect(o.months[2].valueByLocation.Bujanovac).toBe(BigInt(65_000));
    expect(o.totalValue).toBe(BigInt(245_000));
    expect(o.thisMonth).toEqual({ count: 1, value: BigInt(90_000) });
  });

  it("puts an analysis made at 00:30 on 1 January in January (Belgrade time)", () => {
    const o = summarizeYear([a({ createdAt: new Date("2025-12-31T23:30:00Z") })], { ...opts, year: 2026 });

    expect(o.months[0].countByLocation.Preševo).toBe(1);
  });

  it("the positive rate counts only finished results, and pending ones are counted apart", () => {
    const o = summarizeYear([a({ result: "positive" }), a({}), a({ result: null, isDone: false }), a({ result: "positive", isDone: false })], opts);

    expect(o.positiveRate).toBe(50);
    expect(o.pendingCount).toBe(2);
  });

  it("orders kinds of analyses by how many were done", () => {
    const o = summarizeYear([a({ testTypeName: "Bris grla" }), a({}), a({})], opts);

    expect(o.byType.map((t) => [t.name, t.count])).toEqual([["Urinokultura", 2], ["Bris grla", 1]]);
  });

  it("has no current month for a past year, and no rate without results", () => {
    const o = summarizeYear([], { ...opts, year: 2025 });

    expect(o.thisMonth).toBeNull();
    expect(o.positiveRate).toBeNull();
  });
});
