/** Links in our auth e-mails go to the app's own /auth/confirm route (token hash), never through a redirect list. */
export type EmailLinkType = "invite" | "recovery";
const DEFAULT_NEXT = "/auth/set-password";

export function confirmLink(appUrl: string, tokenHash: string, type: EmailLinkType, next: string = DEFAULT_NEXT): string {
  const params = new URLSearchParams({ token_hash: tokenHash, type, next });
  return `${appUrl.replace(/\/$/, "")}/auth/confirm?${params.toString().replace(/%2F/g, "/")}`;
}

/** The page to open after the link: the `next` of a callback URL, else the set-password page. */
export function nextPathFrom(redirectTo: string): string {
  try {
    const next = new URL(redirectTo).searchParams.get("next");
    return next && next.startsWith("/") && !next.startsWith("//") ? next : DEFAULT_NEXT;
  } catch {
    return DEFAULT_NEXT;
  }
}
