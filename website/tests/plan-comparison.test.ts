import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { publishedArticles } from "@/content/resources";
import sr from "../messages/sr.json";
import en from "../messages/en.json";

const MESSAGES_BY_LOCALE = { sr, en } as const;
const MB_PER_GB = 1024;

/** Read as text: importing the app's code would make the website's build depend on the app's packages. */
const APP_PLANS_SOURCE = readFileSync(resolve(process.cwd(), "../src/server/plans.ts"), "utf8");

function appLimit(plan: "free" | "pro", limit: string): string {
  const limits = APP_PLANS_SOURCE.match(new RegExp(`key: "${plan}",[\\s\\S]*?limits: \\{([^}]*)\\}`))?.[1];
  const value = limits?.match(new RegExp(`\\b${limit}: ([\\w]+)`))?.[1];
  if (!value) throw new Error(`Limit ${limit} of plan ${plan} not found in the app's plans.ts`);
  return value.replaceAll("_", "");
}

describe("Free and Pro table on the home page", () => {
  for (const locale of ["sr", "en"] as const) {
    it(`${locale}: shows the limits the app enforces`, () => {
      const [patients, dentists, team, , , dictation, , , storage] = MESSAGES_BY_LOCALE[locale].home.plans.rows;
      expect(patients.free).toContain(appLimit("free", "patients"));
      expect(appLimit("pro", "patients")).toBe("null");
      expect(dentists.free).toBe(appLimit("free", "dentists"));
      expect(dentists.pro).toContain(appLimit("pro", "dentists"));
      expect(team.free).toContain(appLimit("free", "users"));
      expect(team.pro).toContain(appLimit("pro", "users"));
      expect(dictation.pro).toContain(appLimit("pro", "aiMinutesPerMonth"));
      expect(storage.free).toBe(`${appLimit("free", "storageMb")} MB`);
      expect(storage.pro).toBe(`${Number(appLimit("pro", "storageMb")) / MB_PER_GB} GB`);
    });
  }
});

describe("links from the Serbian articles to the home page", () => {
  const labels = publishedArticles("sr")
    .filter((article) => article.translationKey !== "lab-software")
    .map((article) => article.body.flatMap((block) => (block.type === "links" ? block.items : [])).find((item) => item.href === "/")?.label);

  it("every article for dentists has one", () => {
    expect(labels).not.toContain(undefined);
  });

  it("the link text is not the same everywhere", () => {
    expect(new Set(labels).size).toBeGreaterThan(labels.length / 2);
  });
});
