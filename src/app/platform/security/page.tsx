import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { env } from "@/server/env";
import { requirePlatformAdmin } from "@/server/auth/session";
import { createSupabaseServerClient } from "@/server/auth/supabase-server";
import { summarizeMfaFactors } from "@/server/auth/mfa-factors";
import { formatDate } from "@/lib/dates";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AddPasskeyForm, RemovePasskeyButton } from "./passkey-forms";

export const metadata: Metadata = { title: "Bezbednost" };

const TZ = "Europe/Belgrade";

export default async function PlatformSecurityPage() {
  await requirePlatformAdmin();
  if (!env.platformPasskeysEnabled) notFound();
  const { data } = await (await createSupabaseServerClient()).auth.mfa.listFactors();
  const { verifiedTotpFactorId, passkeys } = summarizeMfaFactors(data?.all ?? []);
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Card>
        <CardHeader
          title="Passkey"
          description="Potvrda prijave otiskom prsta, licem ili PIN-om uređaja, bez prepisivanja koda. Passkey važi samo na adresi na kojoj je dodat."
        />
        <CardBody className="space-y-5">
          {passkeys.length > 0 ? (
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {passkeys.map((passkey) => (
                <li key={passkey.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div>
                    <p className="text-sm font-medium text-slate-900">{passkey.name}</p>
                    <p className="text-xs text-slate-500">Dodat {formatDate(new Date(passkey.createdAtUtc), TZ)}</p>
                  </div>
                  <RemovePasskeyButton factorId={passkey.id} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-600">Još nemate passkey.</p>
          )}
          <AddPasskeyForm />
        </CardBody>
      </Card>
      <Card>
        <CardHeader
          title="Aplikacija za autentifikaciju"
          description="Rezervni način potvrde, kada passkey nije pri ruci."
          actions={verifiedTotpFactorId ? <Badge tone="green">Podešena</Badge> : <Badge tone="amber">Nije podešena</Badge>}
        />
      </Card>
    </div>
  );
}
