import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { listRoles } from "@/server/services/staff";
import { uuidParam } from "@/server/page-helpers";
import { NoPermission } from "@/components/ui/page";
import { Alert } from "@/components/ui/alert";
import { DeleteRoleButton, RoleForm } from "../role-form";
import { permissionGroups } from "../groups";
import { deleteRoleAction, saveRoleAction } from "../../actions";

export const metadata: Metadata = { title: "Uloga" };

export default async function RolePage({ params }: PageProps<"/settings/roles/[id]">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "staff.manage")) return <NoPermission />;
  const id = uuidParam((await params).id);
  const role = (await listRoles(ctx)).find((r) => r.id === id);
  if (!role) notFound();
  const isOwner = role.key === "owner";
  const ownerLocked = isOwner && !ctx.roleKeys.includes("owner");

  return (
    <div className="space-y-4">
      <Link href="/settings/roles" className="text-sm text-slate-500 hover:text-slate-800">← Uloge</Link>
      <h2 className="text-lg font-semibold">{role.name}</h2>
      {ownerLocked ? (
        <Alert tone="info">Ulogu vlasnika može menjati samo vlasnik ordinacije.</Alert>
      ) : (
        <RoleForm
          action={saveRoleAction.bind(null, id)}
          groups={permissionGroups(isOwner, ctx.vertical, ctx.modules)}
          initial={{ name: role.name, description: role.description, permissions: role.permissions.map((p) => p.permission) }}
        />
      )}
      {!role.isSystem && (
        <div className="max-w-3xl border-t border-slate-200 pt-4">
          <DeleteRoleButton action={deleteRoleAction.bind(null, id)} />
        </div>
      )}
    </div>
  );
}
