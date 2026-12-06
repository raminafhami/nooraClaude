import { Identity } from "@/auth/models/Identity";
import { UserType } from "@/identity/users/models/UserType";

import { SYSTEM_ROLE_LABEL, UserGroup } from "../models/Group";

export const SYSTEM_ADMIN_ROLE = "system-admin";
export const SUPER_ADMIN_ROLE = "super-admin";

export function isSystemLabeledRole(
	role: Pick<UserGroup, "labels" | "name"> | null | undefined,
): boolean {
	if (role?.name === SUPER_ADMIN_ROLE) return true;
	return (role?.labels ?? []).includes(SYSTEM_ROLE_LABEL);
}

/** Matches backend: UserType.System or membership in `system-admin`. */
export function canManageSystemRoles(
	identity: Identity | null | undefined,
): boolean {
	if (!identity) return false;
	if (identity.type === UserType.System) return true;
	return (identity.groups ?? []).includes(SYSTEM_ADMIN_ROLE);
}

export function canEditRole(
	identity: Identity | null | undefined,
	role: Pick<UserGroup, "labels" | "name"> | null | undefined,
): boolean {
	if (!isSystemLabeledRole(role)) return true;
	return canManageSystemRoles(identity);
}

/** `super-admin` is never deletable (break-glass role). */
export function canDeleteRole(
	identity: Identity | null | undefined,
	role: Pick<UserGroup, "labels" | "name"> | null | undefined,
): boolean {
	if (role?.name === SUPER_ADMIN_ROLE) return false;
	return canEditRole(identity, role);
}
