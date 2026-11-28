import { latinToCyrillic } from "@/lib/text";
import { srLatn, type Messages } from "./sr-Latn";

export type Locale = "sr-Latn" | "sr-Cyrl";

function mapStrings<T>(obj: T, fn: (s: string) => string): T {
  if (typeof obj === "string") return fn(obj) as T;
  return Object.fromEntries(Object.entries(obj as object).map(([k, v]) => [k, mapStrings(v, fn)])) as T;
}

const cache = new Map<Locale, Messages>([["sr-Latn", srLatn]]);

export function getMessages(locale: Locale = "sr-Latn"): Messages {
  let m = cache.get(locale);
  if (!m) {
    // Brand name stays in Latin.
    m = { ...mapStrings(srLatn, latinToCyrillic), app: { ...mapStrings(srLatn.app, latinToCyrillic), name: srLatn.app.name } };
    cache.set(locale, m);
  }
  return m;
}

/** Default UI dictionary (Serbian Latin). Locale selection per clinic/user is a later step. */
export const t = srLatn as Messages;
