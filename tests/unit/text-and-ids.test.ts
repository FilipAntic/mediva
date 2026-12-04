import { describe, expect, it } from "vitest";
import { buildSearchName, foldForSearch, latinToCyrillic, phoneToDigits } from "@/lib/text";
import { isValidJmbg, jmbgBirthDate } from "@/lib/jmbg";
import { safeNextPath } from "@/lib/safe-redirect";
import { getMessages } from "@/i18n";

describe("foldForSearch", () => {
  it("folds Serbian diacritics, Cyrillic and case", () => {
    expect(foldForSearch("Đorđe ŠĆEPANOVIĆ")).toBe("djordje scepanovic");
    expect(foldForSearch("Ђорђе Шћепановић")).toBe("djordje scepanovic");
    expect(foldForSearch("  Žika   Čolić ")).toBe("zika colic");
    expect(buildSearchName("Ivana", "Đorđević")).toBe("ivana djordjevic");
  });
});

describe("latinToCyrillic", () => {
  it("handles digraphs and preserves placeholders", () => {
    expect(latinToCyrillic("Ljubomir Njegoš, Džonić")).toBe("Љубомир Његош, Џонић");
    expect(latinToCyrillic("Termin {name} je potvrđen")).toBe("Термин {name} је потврђен");
  });
  it("derives a complete Cyrillic dictionary but keeps the brand in Latin", () => {
    const cyr = getMessages("sr-Cyrl");
    expect(cyr.nav.patients).toBe("Пацијенти");
    expect(cyr.app.name).toBe("Mediva");
  });
});

describe("phoneToDigits", () => {
  it("normalizes international and local formats to national digits", () => {
    expect(phoneToDigits("+381 64 123 4567")).toBe("0641234567");
    expect(phoneToDigits("00381641234567")).toBe("0641234567");
    expect(phoneToDigits("064/123-45-67")).toBe("0641234567");
    expect(phoneToDigits("")).toBeNull();
  });
});

describe("JMBG", () => {
  it("accepts valid checksums and rejects tampered numbers", () => {
    expect(isValidJmbg("1005980710004")).toBe(true);
    expect(isValidJmbg("0101015000008")).toBe(true);
    expect(isValidJmbg("1005980710005")).toBe(false);
    expect(isValidJmbg("123")).toBe(false);
    expect(isValidJmbg("3213980710004")).toBe(false);
  });
  it("extracts the birth date across centuries", () => {
    expect(jmbgBirthDate("1005980710004")).toBe("1980-05-10");
    expect(jmbgBirthDate("0101015000008")).toBe("2015-01-01");
  });
});

describe("safeNextPath (open-redirect protection)", () => {
  it("allows relative paths only", () => {
    expect(safeNextPath("/patients?q=1")).toBe("/patients?q=1");
    expect(safeNextPath("https://evil.example")).toBe("/");
    expect(safeNextPath("//evil.example")).toBe("/");
    expect(safeNextPath("/\\evil.example")).toBe("/");
    expect(safeNextPath(undefined)).toBe("/");
  });
});
