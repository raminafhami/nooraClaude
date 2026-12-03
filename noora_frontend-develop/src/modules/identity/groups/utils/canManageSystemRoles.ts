import { Identity } from "@/auth/models/Identity";
import { UserType } from "@/identity/users/models/UserType";

import { SYSTEM_ROLE_LABEL, UserGroup } from "../models/Group";

export const SYSTEM_ADMIN_ROLE = "system-admin";

export function isSystemLabeledRole(
	role: Pick<UserGroup, "labels"> | null | undefined,
): boolean {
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
	role: Pick<UserGroup, "labels"> | null | undefined,
): boolean {
	if (!isSystemLabeledRole(role)) return true;
	return canManageSystemRoles(identity);
}
