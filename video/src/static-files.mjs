// @ts-check
/** Serves video/ to the headless browser over http (ES modules do not load from file://). */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";

const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".woff2": "font/woff2",
};
const LOOPBACK_HOST = "127.0.0.1";

/**
 * The file a request path maps to, or null when it is outside the root or not a served type.
 * @param {string} rootDir absolute
 * @param {string} urlPath e.g. "/captures/chart.png"
 * @returns {string | null}
 */
export function resolveStaticPath(rootDir, urlPath) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(urlPath.split("?")[0]);
  } catch {
    return null;
  }
  const filePath = resolve(rootDir, `.${decodedPath === "/" ? "/composition.html" : decodedPath}`);
  if (!filePath.startsWith(rootDir + sep)) return null;
  return extname(filePath) in CONTENT_TYPES ? filePath : null;
}

/**
 * @param {string} filePath
 * @returns {string}
 */
export function contentTypeFor(filePath) {
  const contentType = CONTENT_TYPES[/** @type {keyof typeof CONTENT_TYPES} */ (extname(filePath))];
  if (!contentType) throw new Error(`No content type for ${filePath}.`);
  return contentType;
}

/**
 * Starts a server on a free loopback port. Returns its base URL and a function that stops it.
 * @param {string} rootDir absolute
 * @returns {Promise<{ baseUrl: string, close: () => Promise<void> }>}
 */
export async function serveDirectory(rootDir) {
  const server = createServer(async (request, response) => {
    const filePath = resolveStaticPath(rootDir, request.url ?? "/");
    if (!filePath) return void response.writeHead(404).end();
    try {
      const body = await readFile(filePath);
      response.writeHead(200, { "content-type": contentTypeFor(filePath), "cache-control": "no-store" }).end(body);
    } catch (error) {
      const isMissing = /** @type {NodeJS.ErrnoException} */ (error).code === "ENOENT";
      if (!isMissing) console.error(`Could not serve ${filePath}:`, error);
      response.writeHead(isMissing ? 404 : 500).end();
    }
  });
  await new Promise((done) => server.listen(0, LOOPBACK_HOST, () => done(undefined)));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Static server has no port.");
  return {
    baseUrl: `http://${LOOPBACK_HOST}:${address.port}`,
    close: () => new Promise((done, fail) => server.close((error) => (error ? fail(error) : done()))),
  };
}
