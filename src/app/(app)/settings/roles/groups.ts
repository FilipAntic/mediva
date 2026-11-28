import { PERMISSIONS, PERMISSION_GROUPS, OWNER_LOCKED_PERMISSIONS, type Permission } from "@/server/auth/permissions";
import type { PermissionGroup } from "./role-form";

export function permissionGroups(isOwnerRole: boolean): PermissionGroup[] {
  return Object.entries(PERMISSION_GROUPS).map(([key, label]) => ({
    key,
    label,
    items: (Object.entries(PERMISSIONS) as [Permission, { group: string; label: string }][])
      .filter(([, p]) => p.group === key)
      .map(([code, p]) => ({ code, label: p.label, locked: isOwnerRole && OWNER_LOCKED_PERMISSIONS.includes(code) })),
  }));
}
