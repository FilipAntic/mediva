/** Articles (resources). Filled in Phase 2; typed here so routing helpers can reference them. */
export interface Article {
  translationKey: string;
  locale: "sr" | "en";
  slug: string;
  status: "draft" | "published";
}
export const ARTICLES: Article[] = [];
