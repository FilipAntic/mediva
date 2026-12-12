/**
 * Content-Security-Policy for the clinic app: the main defence against injected scripts (XSS).
 *
 * Scripts run only with this request's nonce ('strict-dynamic' lets those scripts load the app's own chunks).
 * Styles allow 'unsafe-inline' because React `style={{…}}` attributes cannot carry a nonce; injected styles are a much
 * smaller risk than scripts. Supabase is the only other origin: signed image previews, browser uploads, auth callback.
 * No 'upgrade-insecure-requests': HSTS already forces https in production, and it would break `next start` on http locally.
 */
export type ContentSecurityPolicyOptions = {
  nonce: string;
  supabaseUrl: string;
  isDevelopment: boolean;
};

export function buildContentSecurityPolicy({ nonce, supabaseUrl, isDevelopment }: ContentSecurityPolicyOptions): string {
  const supabaseOrigin = new URL(supabaseUrl).origin;
  // In development React uses eval() to rebuild server error stacks in the browser; never in production.
  const devScriptSources = isDevelopment ? ["'unsafe-eval'"] : [];
  const directives: [string, ...string[]][] = [
    ["default-src", "'self'"],
    ["script-src", "'self'", `'nonce-${nonce}'`, "'strict-dynamic'", ...devScriptSources],
    ["style-src", "'self'", "'unsafe-inline'"],
    ["img-src", "'self'", "blob:", "data:", supabaseOrigin],
    ["font-src", "'self'", "data:"],
    ["connect-src", "'self'", supabaseOrigin],
    ["media-src", "'self'", "blob:"],
    ["worker-src", "'self'"],
    ["manifest-src", "'self'"],
    ["frame-src", "'self'"],
    ["object-src", "'none'"],
    ["base-uri", "'none'"],
    ["form-action", "'self'"],
    ["frame-ancestors", "'none'"],
  ];
  return directives.map((directive) => directive.join(" ")).join("; ");
}

/** A fresh, unguessable nonce for one request (base64 of 16 random bytes). */
export function createCspNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes));
}

/** Request header through which the proxy hands the nonce to the root layout. */
export const NONCE_HEADER = "x-nonce";
