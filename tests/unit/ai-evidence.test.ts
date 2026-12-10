import { describe, expect, it } from "vitest";
import { locateEvidence } from "@/lib/ai/evidence";

const T = "Pacijent se javlja zbog bola u donjoj vilici koji traje oko 5 dana. Na zubu 36 vidi se duboka karijesna lezija.";

describe("locateEvidence", () => {
  it("returns the transcript span for a verbatim quote", () => {
    expect(locateEvidence("zbog bola u donjoj vilici", T)).toBe("zbog bola u donjoj vilici");
  });
  it("ignores case, diacritics and punctuation", () => {
    expect(locateEvidence("ZBOG BOLA U DONJOJ VILICI.", T)).toBe("zbog bola u donjoj vilici");
    expect(locateEvidence("traje oko 5 dana na zubu 36", T)).toBe("traje oko 5 dana. Na zubu 36");
  });
  it("accepts a quote whose word endings differ (Serbian cases) and returns the transcript's own words", () => {
    expect(locateEvidence("bol u donjoj vilici koji traje oko 5 dana", T)).toBe("bola u donjoj vilici koji traje oko 5 dana");
    expect(locateEvidence("na zub 36 vidi se duboke karijesne lezije", T)).toBe("Na zubu 36 vidi se duboka karijesna lezija");
  });
  it("returns null for null, empty or too short quotes", () => {
    expect(locateEvidence(null, T)).toBeNull();
    expect(locateEvidence("", T)).toBeNull();
    expect(locateEvidence(" . ", T)).toBeNull();
    expect(locateEvidence("u", T)).toBeNull();
  });
  it("returns null for words that were not dictated", () => {
    expect(locateEvidence("bol u gornjoj vilici", T)).toBeNull();
    expect(locateEvidence("akutni pulpitis", T)).toBeNull();
  });
  it("requires numbers to match exactly", () => {
    expect(locateEvidence("na zubu 46", T)).toBeNull();
    expect(locateEvidence("oko 7 dana", T)).toBeNull();
  });
  it("requires short words to match exactly", () => {
    expect(locateEvidence("se javlja zbog bola i donjoj", T)).toBeNull();
  });
  it("rejects words that only share a stem with a longer ending", () => {
    expect(locateEvidence("bolest u donjoj vilici", T)).toBeNull();
  });
  it("matches whole words in order, not fragments", () => {
    expect(locateEvidence("ntoj vilici", T)).toBeNull();
    expect(locateEvidence("vilici donjoj", T)).toBeNull();
  });
});
