import { describe, expect, it } from "vitest";
import sr from "../messages/sr.json";
import en from "../messages/en.json";
import { leadSchema } from "@/lib/lead-schema";

const MESSAGES_BY_LOCALE = { sr, en } as const;
const EARLY_ACCESS_PATTERN = /rani pristup|ranog pristupa|early access/i;
/** The privacy policy still covers requests already sent through the retired early-access form. */
const PRIVACY_NAMESPACE = "legal.privacy";

function collectStrings(value: unknown, path: string): [string, string][] {
  if (typeof value === "string") return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((item, index) => collectStrings(item, `${path}.${index}`));
  if (value && typeof value === "object") return Object.entries(value).flatMap(([key, item]) => collectStrings(item, path ? `${path}.${key}` : key));
  return [];
}

describe("free start replaces early access", () => {
  for (const locale of ["sr", "en"] as const) {
    const messages = MESSAGES_BY_LOCALE[locale];

    it(`${locale}: no text outside the privacy policy mentions early access`, () => {
      const mentions = collectStrings(messages, "")
        .filter(([path, text]) => !path.startsWith(PRIVACY_NAMESPACE) && EARLY_ACCESS_PATTERN.test(text))
        .map(([path]) => path);
      expect(mentions).toEqual([]);
    });

    it(`${locale}: the presentation page and home page say the Free plan covers 100 patients`, () => {
      expect(messages.contact.start.body).toContain("100");
      expect(messages.home.start.lead).toContain("100");
    });
  }

  it("the lead form no longer accepts an early-access request", () => {
    const result = leadSchema.safeParse({
      requestType: "early", name: "Test", email: "test@example.com", clinicName: "Test", clinicType: "dental", country: "RS", consent: "on",
    });
    expect(result.success).toBe(false);
  });
});
