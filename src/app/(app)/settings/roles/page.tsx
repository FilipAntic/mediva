import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { listRoles } from "@/server/services/staff";
import { sp } from "@/server/page-helpers";
import { Card, CardHeader } from "@/components/ui/card";
import { NoPermission } from "@/components/ui/page";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { LinkButton } from "@/components/ui/button";

export const metadata: Metadata = { title: "Uloge i dozvole" };

export default async function RolesPage({ searchParams }: PageProps<"/settings/roles">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "staff.manage")) return <NoPermission />;
  const roles = await listRoles(ctx);
  const q = await searchParams;
  return (
    <div className="space-y-4">
      {sp(q.saved) && <Alert tone="success">Uloga je sačuvana. Promene važe odmah za sve zaposlene sa tom ulogom.</Alert>}
      {sp(q.deleted) && <Alert tone="success">Uloga je obrisana.</Alert>}
      <Card className="overflow-hidden">
        <CardHeader
          title="Uloge"
          description="Dozvole se proveravaju na serveru za svaku radnju."
          actions={<LinkButton href="/settings/roles/new" size="sm"><Plus aria-hidden />Nova uloga</LinkButton>}
        />
        <ul className="divide-y divide-slate-100">
          {roles.map((r) => (
            <li key={r.id}>
              <Link href={`/settings/roles/${r.id}`} className="flex items-center justify-between gap-4 px-5 py-3 hover:bg-slate-50">
                <span>
                  <span className="flex items-center gap-2 text-sm font-medium text-slate-900">
                    {r.name} {r.isSystem && <Badge>Sistemska</Badge>}
                  </span>
                  {r.description && <span className="block text-xs text-slate-500">{r.description}</span>}
                </span>
                <span className="shrink-0 text-xs text-slate-500">{r.permissions.length} dozvola · {r._count.members} zaposlenih</span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
