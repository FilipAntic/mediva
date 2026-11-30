import { describe, expect, it } from "vitest";
import { initialsOf } from "@/components/sites/site-parts";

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
