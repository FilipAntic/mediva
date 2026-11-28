import type { Metadata } from "next";
import Link from "next/link";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { listRoles, listStaff } from "@/server/services/staff";
import { sp } from "@/server/page-helpers";
import { Card, CardHeader } from "@/components/ui/card";
import { NoPermission } from "@/components/ui/page";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { t } from "@/i18n";
import { formatDateTime } from "@/lib/dates";
import { InviteForm } from "./staff-forms";
import { inviteStaffAction } from "../actions";

export const metadata: Metadata = { title: "Zaposleni" };

const STATUS_TONE = { active: "green", invited: "amber", disabled: "neutral" } as const;

export default async function StaffPage({ searchParams }: PageProps<"/settings/staff">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "staff.manage")) return <NoPermission />;
  const [staff, roles] = await Promise.all([listStaff(ctx), listRoles(ctx)]);
  const saved = sp((await searchParams).saved);

  return (
    <div className="space-y-6">
      {saved && <Alert tone="success">Izmene su sačuvane.</Alert>}
      <Card className="overflow-hidden">
        <CardHeader title="Zaposleni" description={`${staff.filter((s) => s.status === "active").length} aktivnih`} />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">Ime</th>
                <th scope="col" className="px-4 py-3">Uloge</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">Poslednja prijava</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {staff.map((m) => (
                <tr key={m.id} className="group relative cursor-pointer hover:bg-slate-50 has-[a:focus-visible]:bg-teal-50 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:-outline-offset-2 has-[a:focus-visible]:outline-teal-600">
                  <td className="px-4 py-3">
                    <Link href={`/settings/staff/${m.id}`} className="font-medium text-slate-900 group-hover:text-teal-700 after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
                      {[m.title, m.user.fullName].filter(Boolean).join(" ")}
                    </Link>
                    <span className="block text-xs text-slate-500">{m.user.email}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {m.roles.map((r) => <Badge key={r.roleId}>{r.role.name}</Badge>)}
                      {m.provider?.active && <Badge tone="teal">Doktor</Badge>}
                    </div>
                  </td>
                  <td className="px-4 py-3"><Badge tone={STATUS_TONE[m.status]}>{t.membershipStatus[m.status]}</Badge></td>
                  <td className="px-4 py-3 text-slate-600">{m.user.lastLoginAt ? formatDateTime(m.user.lastLoginAt, ctx.timezone) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <InviteForm action={inviteStaffAction} roles={roles.map((r) => ({ id: r.id, name: r.name, description: r.description }))} />
    </div>
  );
}
