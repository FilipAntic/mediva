// @ts-check
/** ffmpeg arguments for turning rendered PNG frames into an Instagram-ready H.264 MP4. Pure. */

/** Draft: small and fast to encode. Final: high quality (lower CRF is better; 18 is visually lossless). */
export const ENCODE_QUALITY = Object.freeze({
  draft: { crf: 26, preset: "veryfast" },
  final: { crf: 18, preset: "slow" },
});

/**
 * @param {{ framesDir: string, fps: number, outFile: string, mode: keyof typeof ENCODE_QUALITY }} options
 * @returns {string[]}
 */
export function buildFfmpegArgs({ framesDir, fps, outFile, mode }) {
  const quality = ENCODE_QUALITY[mode];
  if (!quality) throw new Error(`Unknown encode mode "${mode}" (use draft or final).`);
  return [
    "-y",
    "-loglevel", "error",
    "-framerate", String(fps),
    "-i", `${framesDir}/frame-%05d.png`,
    "-c:v", "libx264",
    "-profile:v", "high",
    // 4:2:0 colour is what phones and Instagram play reliably.
    "-pix_fmt", "yuv420p",
    "-crf", String(quality.crf),
    "-preset", quality.preset,
    "-r", String(fps),
    // Metadata at the start of the file, so playback starts before the whole file is downloaded.
    "-movflags", "+faststart",
    outFile,
  ];
}
