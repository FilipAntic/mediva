import type { Metadata } from "next";
import { ActionForm, CheckboxField, FormMessage, SubmitButton } from "@/components/form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { NoPermission, PageHeader } from "@/components/ui/page";
import { requireTenantContext } from "@/server/auth/session";
import { getGuideState } from "@/server/services/guide";
import { restartToursAction, updateGuidePreferencesAction } from "./actions";

export const metadata: Metadata = { title: "Moj nalog" };

export default async function AccountPage() {
  const ctx = await requireTenantContext();
  if (ctx.support) return <NoPermission />;
  const { preferences } = await getGuideState(ctx);
  return (
    <div className="max-w-3xl">
      <PageHeader title="Moj nalog" description={ctx.userName} />
      <Card>
        <CardHeader title="Pomoć i novosti" description="Važi samo za vas, ne i za ostale zaposlene." />
        <CardBody>
          <ActionForm action={updateGuidePreferencesAction} className="space-y-4">
            <CheckboxField name="toursEnabled" defaultChecked={preferences.toursEnabled} label="Uvodni vodič" hint="Kratko objašnjenje kada prvi put otvorite neki deo aplikacije." />
            <CheckboxField name="tipsEnabled" defaultChecked={preferences.tipsEnabled} label="Saveti" hint="Povremeni predlog za mogućnost koju još niste koristili." />
            <CheckboxField name="newsEnabled" defaultChecked={preferences.newsEnabled} label="Novosti" hint="Obaveštenje kada Mediva dobije novu mogućnost." />
            <FormMessage />
            <SubmitButton>Sačuvaj</SubmitButton>
          </ActionForm>
          {ctx.vertical === "dental" && (
            <ActionForm action={restartToursAction} className="mt-6 space-y-3 border-t border-slate-100 pt-4">
              <p className="text-sm text-slate-600">Želite ponovo da prođete kroz uvodni vodič? Krenuće na Početnoj, a zatim u Kalendaru i kartonu pacijenta kada ih otvorite.</p>
              <SubmitButton variant="secondary" pendingText="Pokretanje…">Pokreni ponovo</SubmitButton>
              <FormMessage />
            </ActionForm>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
