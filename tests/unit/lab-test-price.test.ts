import { describe, expect, it } from "vitest";
import { countWithoutPrice, formatTestPrice, PRICE_NOT_SET } from "@/lib/lab/test-price";

describe("price of an analysis", () => {
  it("says in words that a price has not been entered", () => {
    expect(formatTestPrice(null)).toBe(PRICE_NOT_SET);
  });

  it("shows an entered price, zero included, as money", () => {
    expect(formatTestPrice("900.00")).toContain("900,00");
    expect(formatTestPrice("0.00")).toContain("0,00");
  });

  it("counts only analyses without a price, not those priced at zero", () => {
    expect(countWithoutPrice([{ price: null }, { price: "0.00" }, { price: "900.00" }])).toBe(1);
    expect(countWithoutPrice([])).toBe(0);
  });
});
