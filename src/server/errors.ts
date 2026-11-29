/**
 * Application errors. Messages are user-facing (Serbian) and must never contain health data.
 */
/** PLAN_LIMIT: a plan quota or a feature outside the plan (details: { limit, max } or { feature }). */
export type AppErrorCode = "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "VALIDATION" | "CONFLICT" | "PLAN_LIMIT";

export class AppError extends Error {
  constructor(
    public readonly code: AppErrorCode,
    message: string,
    public readonly fieldErrors?: Record<string, string>,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const forbidden = (message = "Nemate dozvolu za ovu radnju.") => new AppError("FORBIDDEN", message);
export const notFound = (message = "Traženi podatak nije pronađen.") => new AppError("NOT_FOUND", message);
export const conflict = (message: string, details?: Record<string, unknown>) =>
  new AppError("CONFLICT", message, undefined, details);
export const validationError = (fieldErrors: Record<string, string>, message = "Proverite unete podatke.") =>
  new AppError("VALIDATION", message, fieldErrors);
