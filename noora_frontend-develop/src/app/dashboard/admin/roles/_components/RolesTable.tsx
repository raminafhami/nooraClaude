"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FaEye, FaPencilAlt, FaTrash } from "react-icons/fa";
import { toast } from "sonner";

import { useLoggedInUser } from "@/auth/hooks/useLoggedInUser";
import { DynamicLink } from "@/components/ui/dynamic-link";
import { DeleteDialog } from "@/components/ui/dialog/delete-dialog";
import { useDialogs } from "@/components/ui/dialog/use-dialogs";
import {
	buildRoleProcessPresence,
	formatRoleProcessPresence,
	RoleProcessPresenceItem,
} from "@/felo/processes/utils/buildRoleProcessPresence";
import { getLatestProcessesWithStages } from "@/felo/processes/services/getLatestProcessesWithStages";
import { useRoles } from "@/identity/groups/hooks/useRoles";
import { SYSTEM_ROLE_LABEL, UserGroup } from "@/identity/groups/models/Group";
import { deleteGroup } from "@/identity/groups/services/deleteGroup";
import {
	SUPER_ADMIN_ROLE,
	canDeleteRole,
	canEditRole,
} from "@/identity/groups/utils/canManageSystemRoles";
import { Permission } from "@/identity/permissions/models/Permission";
import { getPermissions } from "@/identity/permissions/services/getPermissions";
import { formatAccessibleNavPages } from "@/lib/ui/Navbar/navPageAccessCatalog";
import { Loading } from "@/ui/Loader";
import { Table } from "@/ui/Table";

function permissionIdsOf(role: {
	permissions?: (string | Permission)[];
}): string[] {
	return (role.permissions ?? []).map((permission) =>
		typeof permission === "string" ? permission : permission.id,
	);
}

export function RolesTable() {
	const { identity } = useLoggedInUser();
	const dialogs = useDialogs();
	const { isLoading, error, groups: roles, reload } = useRoles();
	const [presenceByRole, setPresenceByRole] = useState<
		Map<string, RoleProcessPresenceItem[]>
	>(new Map());
	const [presenceLoading, setPresenceLoading] = useState(true);
	const [permissionsById, setPermissionsById] = useState<
		Map<string, Permission>
	>(new Map());

	const handleDelete = useCallback(
		async (role: UserGroup) => {
			const confirmed = await dialogs.open(DeleteDialog, {
				title: `نقش «${role.title}»`,
				onSubmit: async () => {
					await deleteGroup(role.id);
				},
				onError: (err: any) => {
					toast.error(
						typeof err?.message === "string"
							? err.message
							: "حذف نقش انجام نشد.",
					);
				},
			});
			if (confirmed) {
				toast.success("نقش حذف شد.");
				reload();
			}
		},
		[dialogs, reload],
	);

	useEffect(() => {
		if (isLoading) return;
		let cancelled = false;
		(async () => {
			try {
				setPresenceLoading(true);
				const [processes, permissions] = await Promise.all([
					getLatestProcessesWithStages(),
					getPermissions().catch(() => [] as Permission[]),
				]);
				if (cancelled) return;
				setPresenceByRole(
					buildRoleProcessPresence(
						processes,
						(roles ?? []).map((role) => ({
							name: role.name,
							title: role.title,
						})),
					),
				);
				setPermissionsById(
					new Map(permissions.map((permission) => [permission.id, permission])),
				);
			} catch (err) {
				console.error(err);
				if (!cancelled) {
					setPresenceByRole(new Map());
					setPermissionsById(new Map());
				}
			} finally {
				if (!cancelled) setPresenceLoading(false);
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [isLoading, roles]);

	const pagesByRole = useMemo(() => {
		const map = new Map<string, string>();
		for (const role of roles ?? []) {
			const subjects = new Set<string>();
			for (const permissionId of permissionIdsOf(role)) {
				const permission = permissionsById.get(permissionId);
				if (permission?.subject) subjects.add(permission.subject);
			}
			map.set(
				role.name,
				formatAccessibleNavPages(role.name, subjects),
			);
		}
		return map;
	}, [roles, permissionsById]);

	const presenceHint = useMemo(
		() => (presenceLoading ? "در حال تطبیق با فرایندها..." : null),
		[presenceLoading],
	);

	return (
		<>
			<Table.Root>
				<Table.Head>
					<Table.Row className="bg-gray-100 text-right">
						<Table.Cell as="th" className="w-16"></Table.Cell>
						<Table.Cell as="th" className="w-40">
							شناسه
						</Table.Cell>
						<Table.Cell as="th" className="w-40">
							عنوان
						</Table.Cell>
						<Table.Cell as="th" className="w-32">
							سرپرست
						</Table.Cell>
						<Table.Cell as="th">صفحات قابل دسترسی</Table.Cell>
						<Table.Cell as="th">حضور در فرایندها / گام‌ها</Table.Cell>
						<Table.Cell as="th" className="w-8"></Table.Cell>
					</Table.Row>
				</Table.Head>
				<Table.Body>
					{isLoading ? (
						<Table.Row key="loading">
							<Table.Cell></Table.Cell>
							<Table.Cell colSpan={100}>
								<Loading size="sm">در حال دریافت اطلاعات...</Loading>
							</Table.Cell>
						</Table.Row>
					) : error ? (
						<Table.Row key="error">
							<Table.Cell></Table.Cell>
							<Table.Cell colSpan={100}>
								دریافت اطلاعات با خطا روبرو شد.
							</Table.Cell>
						</Table.Row>
					) : roles && roles.length !== 0 ? (
						roles.map((role) => (
							<Table.Row key={role.id}>
								<Table.Cell>
									<Table.Actions>
										<Table.Action className="hover:text-blue-500">
											<DynamicLink
												className="flex h-full w-6 items-center justify-center"
												href={`/dashboard/admin/roles/${role.id}`}
											>
												<FaEye />
											</DynamicLink>
										</Table.Action>
										{identity?.dashboardAccess?.editRoles &&
											canEditRole(identity, role) && (
											<Table.Action className="hover:text-yellow-500">
												<DynamicLink
													className="flex h-full w-6 items-center justify-center"
													href={`/dashboard/admin/roles/${role.id}/edit`}
												>
													<FaPencilAlt />
												</DynamicLink>
											</Table.Action>
										)}
										{identity?.dashboardAccess?.editRoles &&
											canDeleteRole(identity, role) && (
											<Table.Action
												className="hover:text-red-500"
												title="حذف نقش"
												onClick={() => handleDelete(role)}
											>
												<span className="flex h-full w-6 items-center justify-center">
													<FaTrash />
												</span>
											</Table.Action>
										)}
									</Table.Actions>
								</Table.Cell>
								<Table.Cell>
									<span className="inline-flex flex-wrap items-center gap-1">
										{role.name}
										{((role.labels ?? []).includes(SYSTEM_ROLE_LABEL) ||
											role.name === SUPER_ADMIN_ROLE) && (
											<span className="rounded bg-slate-100 px-1.5 py-0.5 text-[0.65rem] text-slate-600">
												سیستمی
											</span>
										)}
									</span>
								</Table.Cell>
								<Table.Cell>
									<DynamicLink href={`/dashboard/admin/roles/${role.id}`}>
										{role.title}
									</DynamicLink>
								</Table.Cell>
								<Table.Cell>
									{(typeof role.parent === "string"
										? roles.find((x) => x.id === role.parent)?.title
										: role.parent?.title) ?? "-"}
								</Table.Cell>
								<Table.Cell className="max-w-md whitespace-normal text-sm leading-6">
									{presenceHint ?? pagesByRole.get(role.name) ?? "-"}
								</Table.Cell>
								<Table.Cell className="max-w-xl whitespace-normal text-sm leading-6">
									{presenceHint ??
										formatRoleProcessPresence(presenceByRole.get(role.name))}
								</Table.Cell>
								<Table.Cell></Table.Cell>
							</Table.Row>
						))
					) : (
						<Table.Row key="empty">
							<Table.Cell></Table.Cell>
							<Table.Cell colSpan={100}>هیچ نقشی وجود ندارد.</Table.Cell>
						</Table.Row>
					)}
				</Table.Body>
			</Table.Root>
		</>
	);
}
