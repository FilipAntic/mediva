import { describe, expect, it } from "vitest";
import { formatProtocolLabel, formatProtocolNumber, protocolCounterKey, protocolYear } from "@/lib/lab/protocol-number";

describe("protocol numbers", () => {
  it("prints six digits", () => {
    expect(formatProtocolNumber(1)).toBe("000001");
    expect(formatProtocolNumber(184)).toBe("000184");
  });

  it("does not cut numbers above six digits", () => {
    expect(formatProtocolNumber(1234567)).toBe("1234567");
  });

  it("labels a number with its year", () => {
    expect(formatProtocolLabel(184, 2026)).toBe("000184 / 2026");
  });

  it("uses the year in the lab's time zone, not UTC", () => {
    const newYearMorningInBelgrade = new Date("2026-12-31T23:30:00Z"); // 00:30 on 1 January 2027 in Belgrade

    expect(protocolYear(newYearMorningInBelgrade, "Europe/Belgrade")).toBe(2027);
    expect(protocolYear(newYearMorningInBelgrade, "UTC")).toBe(2026);
  });

  it("keys the counter by location and year", () => {
    expect(protocolCounterKey("loc-1", 2026)).toBe("lab_protocol:loc-1:2026");
  });
});
