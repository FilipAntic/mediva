import { PERMISSIONS, PERMISSION_GROUPS, OWNER_LOCKED_PERMISSIONS, type Permission } from "@/server/auth/permissions";
import type { TenantVertical } from "@prisma/client";
import { MODULES, isModuleForVertical, moduleOfPermission, type ModuleKey } from "@/server/modules";
import type { PermissionGroup } from "./role-form";

/**
 * Permissions of switched-off modules stay editable (kept for when the module is back) but are marked.
 * Permissions of modules that do not exist for this kind of institution are not shown at all.
 */
export function permissionGroups(isOwnerRole: boolean, vertical: TenantVertical, activeModules?: ReadonlySet<ModuleKey>): PermissionGroup[] {
  const fitsVertical = (code: Permission) => {
    const mod = moduleOfPermission(code);
    return !mod || isModuleForVertical(mod, vertical);
  };
  return Object.entries(PERMISSION_GROUPS).map(([key, label]) => ({
    key,
    label,
    items: (Object.entries(PERMISSIONS) as [Permission, { group: string; label: string }][])
      .filter(([code, p]) => p.group === key && fitsVertical(code))
      .map(([code, p]) => {
        const mod = moduleOfPermission(code);
        const off = mod && activeModules && !activeModules.has(mod);
        return {
          code,
          label: off ? `${p.label} — modul „${MODULES[mod].label}“ je isključen` : p.label,
          locked: isOwnerRole && OWNER_LOCKED_PERMISSIONS.includes(code),
        };
      }),
  })).filter((group) => group.items.length > 0);
}
