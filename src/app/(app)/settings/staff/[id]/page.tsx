import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { listRoles, listStaff } from "@/server/services/staff";
import { uuidParam } from "@/server/page-helpers";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { NoPermission } from "@/components/ui/page";
import { Badge } from "@/components/ui/badge";
import { t } from "@/i18n";
import { EditStaffForm, StatusToggle } from "../staff-forms";
import { resendStaffInviteAction, setStaffStatusAction, updateStaffAction } from "../../actions";
import { ResendInviteButton } from "@/components/resend-invite-button";

export const metadata: Metadata = { title: "Zaposleni" };

export default async function StaffMemberPage({ params }: PageProps<"/settings/staff/[id]">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "staff.manage")) return <NoPermission />;
  const id = uuidParam((await params).id);
  const [staff, roles] = await Promise.all([listStaff(ctx), listRoles(ctx)]);
  const m = staff.find((s) => s.id === id);
  if (!m) notFound();
  const isSelf = m.id === ctx.membershipId;

  return (
    <div className="max-w-3xl space-y-6">
      <Link href="/settings/staff" className="text-sm text-slate-500 hover:text-slate-800">← Zaposleni</Link>
      <Card>
        <CardHeader
          title={[m.title, m.user.fullName].filter(Boolean).join(" ")}
          actions={<Badge>{t.membershipStatus[m.status]}</Badge>}
        />
        <CardBody>
          <EditStaffForm
            action={updateStaffAction.bind(null, id)}
            roles={roles.map((r) => ({ id: r.id, name: r.name, description: r.description }))}
            initial={{
              fullName: m.user.fullName,
              title: m.title,
              email: m.user.email,
              roleIds: m.roles.map((r) => r.roleId),
              isProvider: !!m.provider?.active,
            }}
          />
        </CardBody>
      </Card>
      {!isSelf && m.status !== "invited" && (
        <Card>
          <CardHeader title="Pristup" />
          <CardBody>
            <StatusToggle
              action={setStaffStatusAction.bind(null, id, m.status === "active" ? "disabled" : "active")}
              active={m.status === "active"}
            />
          </CardBody>
        </Card>
      )}
      {m.status === "invited" && (
        <Card>
          <CardHeader title="Pozivnica" description="Pozivnica je poslata. Nalog postaje aktivan kada zaposleni postavi lozinku. Ako mejl nije stigao ili je link istekao, pošaljite novi." />
          <CardBody>
            <ResendInviteButton action={resendStaffInviteAction.bind(null, id)} />
          </CardBody>
        </Card>
      )}
    </div>
  );
}
