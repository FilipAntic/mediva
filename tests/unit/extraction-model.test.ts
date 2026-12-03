import { describe, expect, it } from "vitest";
import { DEFAULT_EXTRACTION_MODEL, extractionModel, fallbackOptions } from "@/server/ai/extraction-model";

describe("extraction model", () => {
  it("defaults to Haiku 5.5 when nothing (or only whitespace) is configured", () => {
    expect(extractionModel(undefined)).toBe("claude-haiku-5-5");
    expect(extractionModel("  ")).toBe(DEFAULT_EXTRACTION_MODEL);
  });
  it("uses the configured model", () => {
    expect(extractionModel("claude-opus-5-5")).toBe("claude-opus-5-5");
  });
  it("asks for server-side fallbacks only on models that support them", () => {
    expect(fallbackOptions("claude-haiku-5-5")).toEqual({});
    expect(fallbackOptions("claude-opus-5-5")).toEqual({ betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" });
    expect(fallbackOptions("claude-sonnet-5-5")).toHaveProperty("fallbacks", "default");
  });
});
