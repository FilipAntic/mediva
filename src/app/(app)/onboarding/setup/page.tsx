import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { saveSetupAction } from "./actions";
import { SetupForm } from "./form";

export const metadata: Metadata = { title: "Podešavanje ordinacije" };

export default async function SetupPage() {
  const ctx = await requireTenantContext();
  if (ctx.vertical !== "dental" || !can(ctx, "clinic.settings.manage")) redirect("/");
  return (
    <Card className="max-w-xl">
      <CardHeader
        title={<span><span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-teal-700">Korak 3 od 3</span>Kako radi vaša ordinacija?</span>}
        description="Tri brza izbora da kalendar odmah odgovara vašem radu. Usluge, cenovnik i vrste termina već imaju predloge koje možete menjati."
      />
      <CardBody><SetupForm action={saveSetupAction} /></CardBody>
    </Card>
  );
}
