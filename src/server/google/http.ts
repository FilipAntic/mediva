/**
 * Shared HTTP plumbing for Google APIs. `fetch` is injected so tests never reach the network.
 * Errors carry only the HTTP status and Google's short reason code: never tokens or response bodies.
 */
export type FetchFunction = typeof fetch;

/** A Google request that hangs must not hold up a booking or a cron run. */
export const GOOGLE_REQUEST_TIMEOUT_MS = 10_000;

const HTTP_TOO_MANY_REQUESTS = 429;
const HTTP_FORBIDDEN = 403;
const HTTP_SERVER_ERROR_MIN = 500;
/** Status used when no HTTP response arrived (network error or timeout). */
const NO_RESPONSE_STATUS = 0;
const RATE_LIMIT_REASONS = new Set(["rateLimitExceeded", "userRateLimitExceeded"]);

export class GoogleApiError extends Error {
  constructor(
    public readonly operation: string,
    public readonly status: number,
    public readonly reason: string | null,
  ) {
    super(`Google ${operation} failed (HTTP ${status}${reason ? `, ${reason}` : ""})`);
    this.name = "GoogleApiError";
  }

  /** Worth trying again later: rate limits, Google-side failures, network problems. */
  get isRetryable(): boolean {
    if (this.status === NO_RESPONSE_STATUS || this.status === HTTP_TOO_MANY_REQUESTS) return true;
    if (this.status >= HTTP_SERVER_ERROR_MIN) return true;
    return this.status === HTTP_FORBIDDEN && this.reason !== null && RATE_LIMIT_REASONS.has(this.reason);
  }
}

export type GoogleRequest = {
  operation: string;
  url: string;
  method: "GET" | "POST" | "PUT" | "DELETE";
  accessToken?: string;
  jsonBody?: unknown;
  formBody?: Record<string, string>;
};

/** Sends the request; returns the response whatever its status (callers decide which statuses are fine). */
export async function sendGoogleRequest(fetchFn: FetchFunction, request: GoogleRequest): Promise<Response> {
  const headers: Record<string, string> = {};
  if (request.accessToken) headers.Authorization = `Bearer ${request.accessToken}`;
  let body: string | undefined;
  if (request.jsonBody !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(request.jsonBody);
  } else if (request.formBody) {
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    body = new URLSearchParams(request.formBody).toString();
  }
  try {
    return await fetchFn(request.url, {
      method: request.method,
      headers,
      body,
      signal: AbortSignal.timeout(GOOGLE_REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new GoogleApiError(request.operation, NO_RESPONSE_STATUS, "noResponse");
  }
}

/** Builds the error for an unexpected response, reading Google's reason code from either error format. */
export async function toGoogleApiError(operation: string, response: Response): Promise<GoogleApiError> {
  return new GoogleApiError(operation, response.status, await readErrorReason(response));
}

async function readErrorReason(response: Response): Promise<string | null> {
  try {
    const body = (await response.json()) as {
      error?: string | { status?: string; errors?: { reason?: string }[] };
    };
    if (typeof body.error === "string") return body.error; // OAuth endpoints: { "error": "invalid_grant" }
    return body.error?.errors?.[0]?.reason ?? body.error?.status ?? null; // Calendar API
  } catch {
    return null;
  }
}

export async function readJson<T>(operation: string, response: Response): Promise<T> {
  if (!response.ok) throw await toGoogleApiError(operation, response);
  try {
    return (await response.json()) as T;
  } catch {
    throw new GoogleApiError(operation, response.status, "invalidJson");
  }
}

/**
 * One readable line for logs and the settings screen: the error class and, for Google, the operation, HTTP
 * status and reason code. Never tokens or Google's message text.
 */
export function describeGoogleError(error: unknown): string {
  if (error instanceof GoogleApiError) return `${error.name} ${error.operation} HTTP ${error.status} ${error.reason ?? ""}`.trim();
  return error instanceof Error ? error.name : "unknown error";
}
