import { describe, expect, it } from "vitest";
import { findNumberGaps, formatNumberRanges } from "@/lib/lab/protocol-book";
import { toCsv } from "@/lib/csv";

describe("protocol number gaps", () => {
  it("finds no gap in a continuous sequence", () => {
    expect(findNumberGaps([3, 1, 2])).toEqual([]);
  });

  it("lists missing numbers between the first and the last", () => {
    expect(findNumberGaps([1, 2, 5, 6, 9])).toEqual([3, 4, 7, 8]);
  });

  it("handles no protocols", () => {
    expect(findNumberGaps([])).toEqual([]);
  });

  it("writes gaps as short ranges", () => {
    expect(formatNumberRanges([3, 4, 7, 9, 10, 11], (n) => String(n).padStart(6, "0"))).toBe("000003–000004, 000007, 000009–000011");
  });
});

describe("CSV", () => {
  it("opens in Serbian Excel: BOM, semicolons, quoted cells, no formulas", () => {
    const out = toCsv(["A", "B"], [["x;y", "=1+1"], [null, 'a"b']]);

    expect(out).toBe('﻿A;B\r\n"x;y";\'=1+1\r\n;"a""b"\r\n');
  });
});
