import type { Metadata } from "next";
import Link from "next/link";
import { requirePlatformAdmin } from "@/server/auth/session";
import { MODULES } from "@/server/modules";
import { PageHeader } from "@/components/ui/page";
import { Card, CardBody } from "@/components/ui/card";
import { ModuleCheckboxes } from "../../module-checkboxes";
import { NewTenantForm } from "./form";

export const metadata: Metadata = { title: "Nova ordinacija" };

export default async function NewTenantPage() {
  await requirePlatformAdmin();
  return (
    <div className="max-w-3xl">
      <Link href="/platform" className="text-sm text-slate-500 hover:text-slate-900">← Ordinacije</Link>
      <PageHeader title="Nova ordinacija" description="Ordinacija dobija podrazumevane uloge, radno vreme, vrste termina i cenovnik. Vlasnik dobija pozivnicu e-mailom." />
      <Card>
        <CardBody>
          <NewTenantForm modules={<ModuleCheckboxes vertical="dental" checked={(m) => MODULES[m].defaultAvailable} />} />
        </CardBody>
      </Card>
    </div>
  );
}
