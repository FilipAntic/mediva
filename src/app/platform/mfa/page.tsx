import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requirePlatformAdmin, getAuthClaims } from "@/server/auth/session";
import { createSupabaseServerClient } from "@/server/auth/supabase-server";
import { summarizeMfaFactors } from "@/server/auth/mfa-factors";
import { env } from "@/server/env";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { MfaEnroll, MfaVerify, PasskeyVerify } from "./mfa-forms";

export const metadata: Metadata = { title: "Dvofaktorska prijava" };

export default async function MfaPage() {
  await requirePlatformAdmin({ allowAal1: true });
  if ((await getAuthClaims())?.aal === "aal2") redirect("/platform");
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.mfa.listFactors();
  const summary = summarizeMfaFactors(data?.all ?? []);
  const { verifiedTotpFactorId } = summary;
  const passkeys = env.platformPasskeysEnabled ? summary.passkeys : [];
  const hasTotp = verifiedTotpFactorId !== null;
  return (
    <div className="mx-auto max-w-md">
      <Card>
        <CardHeader title="Dvofaktorska prijava" description={describeStep(passkeys.length > 0, hasTotp)} />
        <CardBody className="space-y-4">
          {passkeys.length > 0 ? (
            <>
              <PasskeyVerify passkeys={passkeys} />
              {hasTotp && (
                <details className="text-sm">
                  <summary className="cursor-pointer text-slate-600">Koristi kod iz aplikacije</summary>
                  <div className="mt-3"><MfaVerify /></div>
                </details>
              )}
            </>
          ) : hasTotp ? <MfaVerify /> : <MfaEnroll />}
        </CardBody>
      </Card>
    </div>
  );
}

function describeStep(hasPasskey: boolean, hasTotp: boolean): string {
  if (hasPasskey) return "Potvrdite prijavu passkey-jem (otisak prsta, lice ili PIN uređaja).";
  if (hasTotp) return "Unesite 6-cifreni kod iz aplikacije za autentifikaciju.";
  return "Panel platforme zahteva drugi korak prijave. Podesite aplikaciju za autentifikaciju (Google Authenticator, Microsoft Authenticator, 1Password…).";
}
