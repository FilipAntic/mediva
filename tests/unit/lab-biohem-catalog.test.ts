import { describe, expect, it } from "vitest";
import {
  BIOHEM_ANTIBIOTIC_GROUPS, BIOHEM_COMMENTS, BIOHEM_ORGANISMS, BIOHEM_TEST_TYPES, biohemTestCode,
} from "@/lib/lab/biohem-catalog";

const byCode = (code: string) => BIOHEM_TEST_TYPES.find((t) => t.code === code);

describe("Biohem test types", () => {
  it("have unique codes", () => {
    const codes = BIOHEM_TEST_TYPES.map((t) => t.code);

    expect(new Set(codes).size).toBe(codes.length);
  });

  it("keep Biohem's prices: per type, per sub-type, or per culture", () => {
    expect(byCode("URINOKULTURA")?.price).toBe(900);
    expect(byCode("DMP")?.price).toBe(1800);
    expect(byCode("STOLICA:KORP_KULTURA")?.price).toBe(1000);
    expect(byCode("RESPIRATORNI_BRIS:GRLO:BAK_MIK")?.price).toBe(1100);
    expect(byCode("PIOKULTURA:RANE:BAK")?.price).toBe(650);
    expect(byCode("GENITALNI_SEKRETI:VAG_CERV_BRIS:BAK_MIK")?.price).toBe(900);
    expect(byCode("GENITALNI_SEKRETI:MIK_UREA")?.price).toBe(2700);
  });

  it("are named the way Biohem prints them", () => {
    expect(byCode("RESPIRATORNI_BRIS:GRLO:BAK_MIK")?.name).toBe("Bris grla - Bakteriološka i Mikološka kultura");
    expect(byCode("STOLICA:KORP_KULTURA")?.name).toBe("Stolica - Koprokultura");
  });

  it("keep sub-types Biohem no longer offers, but switched off", () => {
    expect(byCode("STOLICA:STOLICA_PARAZIT")?.active).toBe(false);
    expect(byCode("STOLICA:STOLICA_PROTOZOE_PARAZIT")?.active).toBe(true);
  });

  it("every price is set", () => {
    expect(BIOHEM_TEST_TYPES.filter((t) => t.price <= 0)).toEqual([]);
  });
});

describe("Biohem codes", () => {
  it("join type, sub-type and culture, skipping empty parts", () => {
    expect(biohemTestCode("URINOKULTURA", "", undefined)).toBe("URINOKULTURA");
    expect(biohemTestCode("STOLICA", "KORP_KULTURA", null)).toBe("STOLICA:KORP_KULTURA");
    expect(biohemTestCode("RESPIRATORNI_BRIS", "GRLO", "BAK")).toBe("RESPIRATORNI_BRIS:GRLO:BAK");
  });
});

describe("Biohem lists", () => {
  it("name every antibiotic only once", () => {
    const names = BIOHEM_ANTIBIOTIC_GROUPS.flatMap((g) => g.antibiotics);

    expect(new Set(names).size).toBe(names.length);
  });

  it("name every organism only once", () => {
    expect(new Set(BIOHEM_ORGANISMS).size).toBe(BIOHEM_ORGANISMS.length);
  });

  it("attach comments only to existing test types", () => {
    const missing = BIOHEM_COMMENTS.filter((c) => !byCode(c.testCode)).map((c) => c.testCode);

    expect(missing).toEqual([]);
  });
});
