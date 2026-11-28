/**
 * Text helpers for Serbian names and search.
 */

const FOLD_MAP: Record<string, string> = {
  č: "c", ć: "c", š: "s", ž: "z", đ: "dj",
  // Cyrillic → Latin (folded) so searches work across scripts
  а: "a", б: "b", в: "v", г: "g", д: "d", ђ: "dj", е: "e", ж: "z", з: "z", и: "i", ј: "j",
  к: "k", л: "l", љ: "lj", м: "m", н: "n", њ: "nj", о: "o", п: "p", р: "r", с: "s", т: "t",
  ћ: "c", у: "u", ф: "f", х: "h", ц: "c", ч: "c", џ: "dz", ш: "s",
};

/**
 * Fold text for accent-insensitive, script-insensitive search:
 * lowercases, maps Serbian Latin diacritics and Cyrillic to plain ASCII, collapses whitespace.
 * "Đorđe Šćepanović" → "djordje scepanovic"; "Ђорђе" → "djordje".
 */
export function foldForSearch(input: string): string {
  const lower = input.toLocaleLowerCase("sr");
  let out = "";
  for (const ch of lower) out += FOLD_MAP[ch] ?? ch;
  return out
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildSearchName(firstName: string, lastName: string): string {
  return foldForSearch(`${firstName} ${lastName}`);
}

// Serbian Latin → Cyrillic transliteration (digraphs first).
const LAT_TO_CYR: Array<[string, string]> = [
  ["Lj", "Љ"], ["LJ", "Љ"], ["lj", "љ"], ["Nj", "Њ"], ["NJ", "Њ"], ["nj", "њ"],
  ["Dž", "Џ"], ["DŽ", "Џ"], ["dž", "џ"],
  ["A", "А"], ["B", "Б"], ["V", "В"], ["G", "Г"], ["D", "Д"], ["Đ", "Ђ"], ["E", "Е"], ["Ž", "Ж"],
  ["Z", "З"], ["I", "И"], ["J", "Ј"], ["K", "К"], ["L", "Л"], ["M", "М"], ["N", "Н"], ["O", "О"],
  ["P", "П"], ["R", "Р"], ["S", "С"], ["T", "Т"], ["Ć", "Ћ"], ["U", "У"], ["F", "Ф"], ["H", "Х"],
  ["C", "Ц"], ["Č", "Ч"], ["Š", "Ш"],
  ["a", "а"], ["b", "б"], ["v", "в"], ["g", "г"], ["d", "д"], ["đ", "ђ"], ["e", "е"], ["ž", "ж"],
  ["z", "з"], ["i", "и"], ["j", "ј"], ["k", "к"], ["l", "л"], ["m", "м"], ["n", "н"], ["o", "о"],
  ["p", "п"], ["r", "р"], ["s", "с"], ["t", "т"], ["ć", "ћ"], ["u", "у"], ["f", "ф"], ["h", "х"],
  ["c", "ц"], ["č", "ч"], ["š", "ш"],
];

/**
 * Transliterate Serbian Latin text to Cyrillic. Placeholders in braces ({name}) are preserved.
 * Note: words of foreign origin (e.g. "nadživeti" vs "injekcija") are not disambiguated.
 */
export function latinToCyrillic(input: string): string {
  return input
    .split(/(\{[^}]*\})/g)
    .map((part) => {
      if (part.startsWith("{") && part.endsWith("}")) return part;
      let out = "";
      let i = 0;
      outer: while (i < part.length) {
        for (const [lat, cyr] of LAT_TO_CYR) {
          if (part.startsWith(lat, i)) {
            out += cyr;
            i += lat.length;
            continue outer;
          }
        }
        out += part[i];
        i += 1;
      }
      return out;
    })
    .join("");
}

/** Normalize a phone number to national digits: "+381 64/123-45" → "06412345". */
export function phoneToDigits(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let d = phone.replace(/\D/g, "");
  if (d.startsWith("00381")) d = "0" + d.slice(5);
  else if (d.startsWith("381")) d = "0" + d.slice(3);
  return d || null;
}
