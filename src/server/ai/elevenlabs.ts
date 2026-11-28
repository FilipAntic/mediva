import "server-only";
import { AIProviderError, type SpeechToTextProvider } from "./types";

/**
 * ElevenLabs Scribe speech-to-text (POST /v1/speech-to-text, multipart, header xi-api-key).
 * Config (env):
 *  ELEVENLABS_API_KEY        required
 *  ELEVENLABS_MODEL          default "scribe_v2" (also try "scribe_v2_medical")
 *  ELEVENLABS_BASE_URL       default https://api.elevenlabs.io (EU residency: https://api.eu.residency.elevenlabs.io)
 *  ELEVENLABS_ZERO_RETENTION "true" → enable_logging=false (enterprise plans only)
 */
export function elevenLabsStt(): SpeechToTextProvider {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) throw new AIProviderError("not_configured", "ELEVENLABS_API_KEY is not set");
  const model = process.env.ELEVENLABS_MODEL || "scribe_v2";
  const base = (process.env.ELEVENLABS_BASE_URL || "https://api.elevenlabs.io").replace(/\/$/, "");
  const zeroRetention = process.env.ELEVENLABS_ZERO_RETENTION === "true";

  return {
    name: "elevenlabs",
    async transcribe(audio, mimeType) {
      const form = new FormData();
      form.append("model_id", model);
      form.append("language_code", "srp");
      form.append("tag_audio_events", "false");
      form.append("diarize", "false");
      form.append("timestamps_granularity", "none");
      const ext = mimeType.includes("mp4") || mimeType.includes("m4a") ? "m4a" : mimeType.includes("ogg") ? "ogg" : mimeType.includes("wav") ? "wav" : "webm";
      form.append("file", new Blob([audio as BlobPart], { type: mimeType }), `dictation.${ext}`);

      const url = `${base}/v1/speech-to-text${zeroRetention ? "?enable_logging=false" : ""}`;
      let res: Response;
      try {
        res = await fetch(url, { method: "POST", headers: { "xi-api-key": apiKey }, body: form, signal: AbortSignal.timeout(90_000) });
      } catch {
        throw new AIProviderError("network", "Speech-to-text service unreachable");
      }
      if (!res.ok) {
        // Never log the body: it may echo request content.
        throw new AIProviderError(res.status === 401 ? "auth" : res.status === 429 ? "rate_limited" : `http_${res.status}`, "Speech-to-text request failed");
      }
      const data = (await res.json()) as { text?: string; language_code?: string; audio_duration_secs?: number };
      return {
        text: (data.text ?? "").trim(),
        model,
        languageCode: data.language_code ?? null,
        durationSec: typeof data.audio_duration_secs === "number" ? data.audio_duration_secs : null,
      };
    },
  };
}
