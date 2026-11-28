import { PERMISSIONS, PERMISSION_GROUPS, OWNER_LOCKED_PERMISSIONS, type Permission } from "@/server/auth/permissions";
import { MODULES, moduleOfPermission, type ModuleKey } from "@/server/modules";
import type { PermissionGroup } from "./role-form";

/** Permissions of switched-off modules stay editable (kept for when the module is back) but are marked. */
export function permissionGroups(isOwnerRole: boolean, activeModules?: ReadonlySet<ModuleKey>): PermissionGroup[] {
  return Object.entries(PERMISSION_GROUPS).map(([key, label]) => ({
    key,
    label,
    items: (Object.entries(PERMISSIONS) as [Permission, { group: string; label: string }][])
      .filter(([, p]) => p.group === key)
      .map(([code, p]) => {
        const mod = moduleOfPermission(code);
        const off = mod && activeModules && !activeModules.has(mod);
        return {
          code,
          label: off ? `${p.label} — modul „${MODULES[mod].label}“ je isključen` : p.label,
          locked: isOwnerRole && OWNER_LOCKED_PERMISSIONS.includes(code),
        };
      }),
  }));
}
