import { describe, expect, it } from "vitest";
import { initialsOf, servicesCount } from "@/components/sites/site-parts";

describe("dentist initials", () => {
  it("skips professional titles", () => {
    expect(initialsOf("dr stom. Jelena Marković")).toBe("JM");
    expect(initialsOf("Prof. dr Marko Petrović")).toBe("MP");
    expect(initialsOf("spec. dr stom. Ana Ilić")).toBe("AI");
  });
  it("uses at most two names and handles a single name", () => {
    expect(initialsOf("Ana Marija Kovač")).toBe("AM");
    expect(initialsOf("Ana")).toBe("A");
  });
});

describe("servicesCount", () => {
  it.each([[1, "1 usluga"], [2, "2 usluge"], [4, "4 usluge"], [5, "5 usluga"], [12, "12 usluga"], [21, "21 usluga"], [22, "22 usluge"]])("%i → %s", (n, text) => {
    expect(servicesCount(n)).toBe(text);
  });
});
