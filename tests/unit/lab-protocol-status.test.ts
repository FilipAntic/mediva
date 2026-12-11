import { describe, expect, it } from "vitest";
import { protocolStatusFor } from "@/lib/lab/protocol-status";

const at = new Date("2026-12-11T10:00:00Z");

describe("protocol status", () => {
  it("is open while any analysis is not done", () => {
    expect(protocolStatusFor([{ doneAt: at, cancelledAt: null }, { doneAt: null, cancelledAt: null }])).toBe("open");
  });

  it("is completed when every analysis is done", () => {
    expect(protocolStatusFor([{ doneAt: at, cancelledAt: null }, { doneAt: at, cancelledAt: null }])).toBe("completed");
  });

  it("ignores removed analyses", () => {
    expect(protocolStatusFor([{ doneAt: at, cancelledAt: null }, { doneAt: null, cancelledAt: at }])).toBe("completed");
  });

  it("stays open when no analysis is left", () => {
    expect(protocolStatusFor([])).toBe("open");
    expect(protocolStatusFor([{ doneAt: null, cancelledAt: at }])).toBe("open");
  });
});
