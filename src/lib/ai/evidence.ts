import { foldForMatch } from "./normalize";

/**
 * Finds where an AI evidence quote sits in the (normalized) transcript and returns the transcript's own words.
 *
 * The quote's words must match consecutive transcript words, in order. Case, diacritics and punctuation are ignored.
 * Because Serbian inflects words, a word may differ in its ending ("bol" ↔ "bola", "zub" ↔ "zubu"), but:
 * - numbers (tooth numbers, doses, periods) must match exactly;
 * - short words ("u", "i", "na") must match exactly;
 * - otherwise both words share a stem of at least MIN_STEM_LENGTH letters and differ by at most
 *   MAX_ENDING_DIFFERENCE trailing letters on each side.
 */
const MIN_STEM_LENGTH = 3;
const MAX_ENDING_DIFFERENCE = 2;
const MIN_QUOTE_LENGTH = 2;
const WORD = /[\p{L}\p{N}]+/gu;

interface TranscriptWord {
  folded: string;
  start: number;
  end: number;
}

function splitWords(text: string): TranscriptWord[] {
  return [...text.matchAll(WORD)].map((m) => ({ folded: foldForMatch(m[0]), start: m.index, end: m.index + m[0].length }));
}

function commonPrefixLength(a: string, b: string): number {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}

function isSameWordUpToEnding(quoted: string, dictated: string): boolean {
  if (quoted === dictated) return true;
  if (/\d/.test(quoted) || /\d/.test(dictated)) return false;
  const stem = commonPrefixLength(quoted, dictated);
  return (
    stem >= MIN_STEM_LENGTH &&
    quoted.length - stem <= MAX_ENDING_DIFFERENCE &&
    dictated.length - stem <= MAX_ENDING_DIFFERENCE
  );
}

/** The matching transcript span (original spelling), or null when the quote cannot be traced to the transcript. */
export function locateEvidence(quote: string | null, transcript: string): string | null {
  if (!quote) return null;
  const quoted = splitWords(quote).map((w) => w.folded);
  if (quoted.join(" ").length < MIN_QUOTE_LENGTH) return null;
  const dictated = splitWords(transcript);

  for (let start = 0; start + quoted.length <= dictated.length; start++) {
    const matches = quoted.every((word, offset) => isSameWordUpToEnding(word, dictated[start + offset].folded));
    if (matches) return transcript.slice(dictated[start].start, dictated[start + quoted.length - 1].end);
  }
  return null;
}
