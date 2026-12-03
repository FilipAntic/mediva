/**
 * Which Claude model writes the clinical note draft, and the request options that model supports.
 * Haiku 5.5 is the default: 100/100 on the Serbian dictation eval (scripts/ai-eval) at ~1/45 of Opus' cost.
 */
export const DEFAULT_EXTRACTION_MODEL = "claude-haiku-5-5";

/** Models with server-side refusal fallbacks (Haiku 5.5 has none: a refusal is reported as an error instead). */
const MODELS_WITH_SERVER_FALLBACK = new Set(["claude-opus-5-5", "claude-sonnet-5-5"]);

export function extractionModel(configured: string | undefined): string {
  return configured?.trim() || DEFAULT_EXTRACTION_MODEL;
}

export function fallbackOptions(model: string): { betas: ["server-side-fallback-2026-07-01"]; fallbacks: "default" } | Record<string, never> {
  return MODELS_WITH_SERVER_FALLBACK.has(model) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } : {};
}
