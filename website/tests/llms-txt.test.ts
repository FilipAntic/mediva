import { describe, expect, it } from "vitest";
import { buildLlmsTxt } from "@/lib/llms-txt";

const content = {
  title: "Mediva",
  summary: "Software for dental practices\nin Serbia.",
  details: ["Free up to 100 patients."],
  sections: [
    { title: "Main pages", links: [{ label: "Pricing", url: "https://x/sr/cene", note: "Plans and prices." }, { label: "Demo", url: "https://x/sr/demo" }] },
    { title: "Articles", links: [] },
  ],
};

describe("llms.txt", () => {
  it("starts with the title and a one-line summary as a quote", () => {
    const lines = buildLlmsTxt(content).split("\n");
    expect(lines[0]).toBe("# Mediva");
    expect(lines[2]).toBe("> Software for dental practices in Serbia.");
  });

  it("lists links as Markdown, with the note after a colon when there is one", () => {
    const text = buildLlmsTxt(content);
    expect(text).toContain("## Main pages\n\n- [Pricing](https://x/sr/cene): Plans and prices.\n- [Demo](https://x/sr/demo)");
  });

  it("leaves out a section without links", () => {
    expect(buildLlmsTxt(content)).not.toContain("## Articles");
  });

  it("ends with a single newline", () => {
    expect(buildLlmsTxt(content).endsWith("demo)\n")).toBe(true);
  });
});
