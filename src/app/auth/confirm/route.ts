import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/server/auth/supabase-server";
import { safeNextPath } from "@/lib/safe-redirect";

const ALLOWED_TYPES: EmailOtpType[] = ["invite", "recovery", "email", "signup", "magiclink", "email_change"];

/**
 * Landing endpoint for e-mail links (invitation, password recovery).
 * Supports token_hash links (recommended, see supabase/templates) and PKCE `code` links.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safeNextPath(url.searchParams.get("next"), "/");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const code = url.searchParams.get("code");
  const supabase = await createSupabaseServerClient();

  let ok = false;
  if (tokenHash && type && ALLOWED_TYPES.includes(type)) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    ok = !error;
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  }
  // Relative Location keeps the user on the host they opened the link with (never an external host:
  // `next` is validated as a same-origin path). Session cookies set above are attached by Next.js.
  return new NextResponse(null, { status: 303, headers: { Location: ok ? next : "/login?error=link" } });
}
