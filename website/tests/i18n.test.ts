import { describe, expect, it } from "vitest";
import sr from "../messages/sr.json";
import en from "../messages/en.json";

type Json = string | number | boolean | null | Json[] | { [k: string]: Json };

/** Flatten to "a.b.0.c" → value, so arrays of content blocks are compared too. */
function flatten(obj: Json, prefix = "", out: Record<string, Json> = {}) {
  if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) flatten(v as Json, prefix ? `${prefix}.${k}` : k, out);
  } else out[prefix] = obj;
  return out;
}
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)/g)].map((m) => m[1]).sort();

describe("translations", () => {
  const a = flatten(sr as Json);
  const b = flatten(en as Json);

  it("Serbian and English have exactly the same keys (no missing or extra text)", () => {
    expect(Object.keys(b).filter((k) => !(k in a))).toEqual([]);
    expect(Object.keys(a).filter((k) => !(k in b))).toEqual([]);
  });

  it("no empty strings", () => {
    expect(Object.entries(a).filter(([, v]) => v === "").map(([k]) => k)).toEqual([]);
    expect(Object.entries(b).filter(([, v]) => v === "").map(([k]) => k)).toEqual([]);
  });

  it("ICU placeholders match between languages", () => {
    const mismatched = Object.keys(a).filter((k) => typeof a[k] === "string" && JSON.stringify(placeholders(a[k] as string)) !== JSON.stringify(placeholders(String(b[k]))));
    expect(mismatched).toEqual([]);
  });

  it("Serbian uses Latin script with diacritics (no Cyrillic mixed in) and keeps the brand name untranslated", () => {
    expect(Object.entries(a).filter(([, v]) => typeof v === "string" && /[Ѐ-ӿ]/.test(v)).map(([k]) => k)).toEqual([]);
    const brandKeys = Object.keys(b).filter((k) => typeof b[k] === "string" && (b[k] as string).includes("Mediva"));
    expect(brandKeys.filter((k) => typeof a[k] === "string" && !(a[k] as string).includes("Mediva"))).toEqual([]);
  });
});
