import { describe, expect, it } from "vitest";
import { settingsTabsFor } from "@/app/(app)/settings/tabs";

describe("settings tabs", () => {
  it("a laboratory does not see the dental website, calendar and price-list settings", () => {
    const hrefs = settingsTabsFor("laboratory").map((t) => t.href);

    expect(hrefs).not.toContain("/settings/site");
    expect(hrefs).not.toContain("/settings/schedule");
    expect(hrefs).not.toContain("/settings/catalog");
    expect(settingsTabsFor("laboratory")[0].label).toBe("Ustanova");
  });

  it("a dental clinic keeps every tab", () => {
    expect(settingsTabsFor("dental").map((t) => t.href)).toContain("/settings/schedule");
    expect(settingsTabsFor("dental")[0].label).toBe("Ordinacija");
  });
});
