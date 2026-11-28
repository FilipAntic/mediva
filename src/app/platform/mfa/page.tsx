import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requirePlatformAdmin, getAuthClaims } from "@/server/auth/session";
import { createSupabaseServerClient } from "@/server/auth/supabase-server";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { MfaEnroll, MfaVerify } from "./mfa-forms";

export const metadata: Metadata = { title: "Dvofaktorska prijava" };

export default async function MfaPage() {
  await requirePlatformAdmin({ allowAal1: true });
  if ((await getAuthClaims())?.aal === "aal2") redirect("/platform");
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.mfa.listFactors();
  const hasFactor = (data?.totp.length ?? 0) > 0;
  return (
    <div className="mx-auto max-w-md">
      <Card>
        <CardHeader
          title="Dvofaktorska prijava"
          description={hasFactor
            ? "Unesite 6-cifreni kod iz aplikacije za autentifikaciju."
            : "Panel platforme zahteva drugi korak prijave. Podesite aplikaciju za autentifikaciju (Google Authenticator, Microsoft Authenticator, 1Password…)."}
        />
        <CardBody>{hasFactor ? <MfaVerify /> : <MfaEnroll />}</CardBody>
      </Card>
    </div>
  );
}
