"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createBrowserClient } from "@supabase/ssr";
import { Loader2 } from "lucide-react";
import { SUPABASE_COOKIE_OPTIONS } from "@/lib/supabase-cookie";
import { safeNextPath } from "@/lib/safe-redirect";

/**
 * Landing page for e-mail links that use Supabase's default templates: the session arrives in the URL
 * fragment (#access_token=…), which never reaches the server. We store it as the normal auth cookie and continue.
 * Links from MEDORA's own templates (token_hash) and PKCE codes are forwarded to /auth/confirm.
 */
export default function AuthCallbackPage() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Report errors asynchronously (not synchronously inside the effect body).
    const fail = (message: string) => queueMicrotask(() => setError(message));
    const url = new URL(window.location.href);
    const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
    const type = hash.get("type") ?? url.searchParams.get("type");
    const next = safeNextPath(url.searchParams.get("next"), type === "invite" || type === "recovery" ? "/auth/set-password" : "/");

    if (url.searchParams.get("code") || url.searchParams.get("token_hash")) {
      window.location.replace(`/auth/confirm${url.search}`);
      return;
    }
    if (hash.get("error_description") || hash.get("error")) {
      fail("Link je neispravan ili je istekao. Zatražite novi.");
      return;
    }
    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    if (!access_token || !refresh_token) {
      fail("Link je neispravan ili je istekao. Zatražite novi.");
      return;
    }
    // Remove tokens from the address bar/history immediately.
    window.history.replaceState(null, "", url.pathname + url.search);
    const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
      cookieOptions: SUPABASE_COOKIE_OPTIONS,
    });
    supabase.auth.setSession({ access_token, refresh_token }).then(({ error: e }) => {
      if (e) setError("Prijava preko linka nije uspela. Zatražite novi link.");
      else window.location.replace(next);
    });
  }, []);

  if (error) {
    return (
      <div className="space-y-3 text-sm">
        <p className="font-medium text-slate-900">{error}</p>
        <Link href="/auth/forgot" className="text-teal-700 hover:underline">Zatraži novi link</Link>
      </div>
    );
  }
  return (
    <p className="flex items-center gap-2 text-sm text-slate-600">
      <Loader2 className="size-4 animate-spin" aria-hidden /> Prijavljivanje…
    </p>
  );
}
