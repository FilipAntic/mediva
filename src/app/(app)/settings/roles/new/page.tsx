import type { Metadata } from "next";
import Link from "next/link";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { NoPermission } from "@/components/ui/page";
import { RoleForm } from "../role-form";
import { permissionGroups } from "../groups";
import { saveRoleAction } from "../../actions";

export const metadata: Metadata = { title: "Nova uloga" };

export default async function NewRolePage() {
  const ctx = await requireTenantContext();
  if (!can(ctx, "staff.manage")) return <NoPermission />;
  return (
    <div className="space-y-4">
      <Link href="/settings/roles" className="text-sm text-slate-500 hover:text-slate-800">← Uloge</Link>
      <h2 className="text-lg font-semibold">Nova uloga</h2>
      <RoleForm action={saveRoleAction.bind(null, null)} groups={permissionGroups(false, ctx.vertical, ctx.modules)} initial={{ name: "", description: null, permissions: [] }} />
    </div>
  );
}
