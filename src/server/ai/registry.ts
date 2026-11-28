import "server-only";
import { AIProviderError, type ClinicalExtractionProvider, type SpeechToTextProvider } from "./types";
import { elevenLabsStt } from "./elevenlabs";
import { claudeExtractor } from "./claude-extractor";
import { fakeExtractor, fakeStt } from "./fake-providers";

const isProd = process.env.NODE_ENV === "production";

/** Real providers when configured; synthetic test providers in development; error in production. */
export function getSttProvider(): SpeechToTextProvider {
  if (process.env.ELEVENLABS_API_KEY) return elevenLabsStt();
  if (!isProd) return fakeStt();
  throw new AIProviderError("not_configured", "Speech-to-text provider is not configured");
}

export function getExtractionProvider(): ClinicalExtractionProvider {
  if (process.env.ANTHROPIC_API_KEY) return claudeExtractor();
  if (!isProd) return fakeExtractor();
  throw new AIProviderError("not_configured", "Extraction provider is not configured");
}
