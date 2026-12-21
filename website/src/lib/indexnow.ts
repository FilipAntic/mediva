/**
 * IndexNow (https://www.indexnow.org): tells Bing (the index behind ChatGPT search and Copilot) and other engines
 * that pages changed, instead of waiting for a crawl. The key is public by design (served as a text file); it
 * lives in INDEXNOW_KEY so it can be rotated without a code change.
 */
const KEY_PATTERN = /^[a-zA-Z0-9-]{8,128}$/;

/** The key from the environment, or null when it is unset or not in the format IndexNow accepts. */
export function parseIndexNowKey(raw: string | undefined): string | null {
  const key = raw?.trim();
  return key && KEY_PATTERN.test(key) ? key : null;
}
