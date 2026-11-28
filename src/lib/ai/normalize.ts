/**
 * Deterministic clean-up of a Serbian dictation transcript before AI extraction.
 * The raw transcript is always kept unchanged; this normalized copy is what the extractor sees
 * and what evidence quotes are checked against.
 *
 * - Cyrillic → Latin
 * - Spoken numbers → digits ("trideset šest" → "36", "sedam dana" → "7 dana")
 * - Tooth numbers spoken digit by digit after "zub" ("zub tri šest" → "zub 36")
 */

const CYR_TO_LAT: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", ђ: "đ", е: "e", ж: "ž", з: "z", и: "i", ј: "j", к: "k", л: "l",
  љ: "lj", м: "m", н: "n", њ: "nj", о: "o", п: "p", р: "r", с: "s", т: "t", ћ: "ć", у: "u", ф: "f", х: "h",
  ц: "c", ч: "č", џ: "dž", ш: "š",
  А: "A", Б: "B", В: "V", Г: "G", Д: "D", Ђ: "Đ", Е: "E", Ж: "Ž", З: "Z", И: "I", Ј: "J", К: "K", Л: "L",
  Љ: "Lj", М: "M", Н: "N", Њ: "Nj", О: "O", П: "P", Р: "R", С: "S", Т: "T", Ћ: "Ć", У: "U", Ф: "F", Х: "H",
  Ц: "C", Ч: "Č", Џ: "Dž", Ш: "Š",
};

export function cyrillicToLatin(input: string): string {
  let out = "";
  for (const ch of input) out += CYR_TO_LAT[ch] ?? ch;
  return out;
}

/** Fold diacritics for matching number words ("šest" and "sest" both match). */
function fold(word: string): string {
  return word
    .toLocaleLowerCase("sr")
    .replace(/[čć]/g, "c")
    .replace(/š/g, "s")
    .replace(/ž/g, "z")
    .replace(/đ/g, "dj");
}

const UNITS: Record<string, number> = {
  nula: 0, jedan: 1, jedna: 1, jedno: 1, dva: 2, dve: 2, dvije: 2, tri: 3, cetiri: 4, pet: 5, sest: 6,
  sedam: 7, osam: 8, devet: 9,
};
const TEENS: Record<string, number> = {
  deset: 10, jedanaest: 11, dvanaest: 12, trinaest: 13, cetrnaest: 14, petnaest: 15, sesnaest: 16,
  sedamnaest: 17, osamnaest: 18, devetnaest: 19,
};
const TENS: Record<string, number> = {
  dvadeset: 20, trideset: 30, cetrdeset: 40, pedeset: 50, sezdeset: 60, sedamdeset: 70, osamdeset: 80, devedeset: 90,
};
const TOOTH_WORDS = new Set(["zub", "zuba", "zubu", "zubom", "zubi", "zube", "zubima"]);

/** Split into word tokens and separators, keeping everything so the text can be rebuilt. */
function tokenize(s: string): string[] {
  return s.split(/(\s+|[.,;:!?()"„“”-])/).filter((t) => t !== "");
}

const isWord = (t: string) => /^[\p{L}\p{N}]+$/u.test(t);

export function normalizeTranscript(raw: string): string {
  const latin = cyrillicToLatin(raw).replace(/\s+/g, " ").trim();
  const tokens = tokenize(latin);
  const out: string[] = [];

  // Index of the next word token at or after i (skipping single spaces only).
  const nextWord = (i: number): number => {
    let j = i;
    while (j < tokens.length && /^\s+$/.test(tokens[j])) j++;
    return j < tokens.length && isWord(tokens[j]) ? j : -1;
  };

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (!isWord(tok)) {
      out.push(tok);
      continue;
    }
    const f = fold(tok);

    // Tooth digit-by-digit: "zub tri šest" → "zub 36" (quadrant 1–8, tooth 1–8).
    if (TOOTH_WORDS.has(f)) {
      out.push(tok);
      const a = nextWord(i + 1);
      const b = a >= 0 ? nextWord(a + 1) : -1;
      const qa = a >= 0 ? UNITS[fold(tokens[a])] : undefined;
      const qb = b >= 0 ? UNITS[fold(tokens[b])] : undefined;
      if (qa !== undefined && qb !== undefined && qa >= 1 && qa <= 8 && qb >= 1 && qb <= 8) {
        out.push(" ", `${qa}${qb}`);
        i = b;
      }
      continue;
    }

    if (f in TENS) {
      let value = TENS[f];
      let end = i;
      // "trideset šest" / "trideset i šest"
      let j = nextWord(i + 1);
      if (j >= 0 && fold(tokens[j]) === "i") j = nextWord(j + 1);
      if (j >= 0 && fold(tokens[j]) in UNITS && UNITS[fold(tokens[j])] > 0) {
        value += UNITS[fold(tokens[j])];
        end = j;
      }
      out.push(String(value));
      i = end;
      continue;
    }
    if (f in TEENS) {
      out.push(String(TEENS[f]));
      continue;
    }
    // Lone unit words become digits only when followed by a unit of measure or after "za" (time spans),
    // to avoid changing ordinary words (e.g. "jedan zub" stays readable either way).
    if (f in UNITS) {
      const next = nextWord(i + 1);
      const nf = next >= 0 ? fold(tokens[next]) : "";
      if (/^(dan|dana|nedelja|nedelje|nedelju|mesec|meseca|meseci|sat|sata|sati|minut|minuta|mm|ml|mg|puta|kanal|kanala|posete|poseta)$/.test(nf)) {
        out.push(String(UNITS[f]));
        continue;
      }
    }
    out.push(tok);
  }
  return out.join("").replace(/\s+/g, " ").trim();
}

/** Lowercased, diacritic-folded, whitespace-collapsed text for robust "is this quote in the transcript" checks. */
export function foldForMatch(s: string): string {
  return fold(cyrillicToLatin(s))
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[„“”"'.,;:!?()-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
