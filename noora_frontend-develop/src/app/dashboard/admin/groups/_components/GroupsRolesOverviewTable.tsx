"use client";

import { useEffect, useState } from "react";

import { Spinner } from "@/components/ui/spinner";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import {
	buildRoleProcessPresence,
	formatRoleProcessPresence,
	RoleProcessPresenceItem,
} from "@/felo/processes/utils/buildRoleProcessPresence";
import { getLatestProcessesWithStages } from "@/felo/processes/services/getLatestProcessesWithStages";
import { UserGroup } from "@/identity/groups/models/Group";
import { UserGroupType } from "@/identity/groups/models/GroupType";
import { getGroups } from "@/identity/groups/services/getGroups";
import { Permission } from "@/identity/permissions/models/Permission";
import { getPermissions } from "@/identity/permissions/services/getPermissions";
import { formatAccessibleNavPages } from "@/lib/ui/Navbar/navPageAccessCatalog";
import { getUsers } from "@/identity/users/services/getUsers";

type RoleSummary = {
	name: string;
	title: string;
	permissionIds?: string[];
};

type GroupOverviewRow = {
	id: string;
	name: string;
	title: string;
	typeLabel: string;
	roles: RoleSummary[];
};

function roleWorkSummary(
	role: RoleSummary,
	presenceByRole: Map<string, RoleProcessPresenceItem[]>,
	permissionsById: Map<string, Permission>,
): string {
	const subjects = new Set<string>();
	for (const permissionId of role.permissionIds ?? []) {
		const permission = permissionsById.get(permissionId);
		if (permission?.subject) subjects.add(permission.subject);
	}
	const pages = formatAccessibleNavPages(role.name, subjects);
	const processes = formatRoleProcessPresence(presenceByRole.get(role.name));
	const parts = [
		role.title || role.name,
		pages !== "-" ? `صفحات: ${pages}` : null,
		processes !== "-" ? `فرایندها: ${processes}` : null,
	].filter(Boolean);
	return parts.join(" — ");
}

function permissionIdsOf(role: UserGroup): string[] {
	return (role.permissions ?? []).map((permission) =>
		typeof permission === "string" ? permission : permission.id,
	);
}

function resolveUserGroupRefs(
	entries: Array<string | UserGroup> | undefined,
	byId: Map<string, UserGroup>,
): UserGroup[] {
	const out: UserGroup[] = [];
	for (const entry of entries ?? []) {
		if (typeof entry === "string") {
			const found = byId.get(entry);
			if (found) out.push(found);
		} else {
			out.push(entry);
		}
	}
	return out;
}

function GroupsRolesOverviewTable() {
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [rows, setRows] = useState<GroupOverviewRow[]>([]);
	const [presenceByRole, setPresenceByRole] = useState<
		Map<string, RoleProcessPresenceItem[]>
	>(new Map());
	const [permissionsById, setPermissionsById] = useState<
		Map<string, Permission>
	>(new Map());
	const [note, setNote] = useState<string | null>(null);

	useEffect(() => {
		let cancelled = false;
		(async () => {
			try {
				setLoading(true);
				setError(null);

				const [orgGroups, orgSections, roles, users, processes, permissions] =
					await Promise.all([
						getGroups(UserGroupType.Group, { sort: { title: "asc" } }),
						getGroups(UserGroupType.Section, { sort: { title: "asc" } }),
						getGroups(UserGroupType.Role, { sort: { title: "asc" } }),
						getUsers({ populate: ["groups"] }).catch(() =>
							getUsers({}).catch(() => []),
						),
						getLatestProcessesWithStages().catch(() => []),
						getPermissions().catch(() => [] as Permission[]),
					]);

				if (cancelled) return;

				const allKnown = [...orgGroups, ...orgSections, ...roles];
				const byId = new Map(allKnown.map((g) => [g.id, g]));

				setPermissionsById(
					new Map(permissions.map((permission) => [permission.id, permission])),
				);
				setPresenceByRole(
					buildRoleProcessPresence(
						processes,
						roles.map((role) => ({ name: role.name, title: role.title })),
					),
				);

				const containers: UserGroup[] = [...orgGroups, ...orgSections];
				const rolesByContainer = new Map<string, Map<string, RoleSummary>>();

				for (const container of containers) {
					rolesByContainer.set(container.id, new Map());
				}

				for (const user of users) {
					const memberships = resolveUserGroupRefs(user.groups as any, byId);
					const userRoles = memberships.filter(
						(g) => g.type === UserGroupType.Role,
					);
					const userContainers = memberships.filter(
						(g) =>
							g.type === UserGroupType.Group ||
							g.type === UserGroupType.Section,
					);

					for (const container of userContainers) {
						const bucket =
							rolesByContainer.get(container.id) ??
							new Map<string, RoleSummary>();
						for (const role of userRoles) {
							bucket.set(role.name, {
								name: role.name,
								title: role.title || role.name,
								permissionIds: permissionIdsOf(role),
							});
						}
						rolesByContainer.set(container.id, bucket);
					}
				}

				const overview: GroupOverviewRow[] = containers.map((container) => ({
					id: container.id,
					name: container.name,
					title: container.title,
					typeLabel:
						container.type === UserGroupType.Section ? "واحد" : "گروه",
					roles: Array.from(
						(rolesByContainer.get(container.id) ?? new Map()).values(),
					).sort((a, b) => a.title.localeCompare(b.title, "fa")),
				}));

				// Operational role-groups: always list roles (JWT/BPMN group names)
				const operational: GroupOverviewRow[] = roles.map((role) => ({
					id: `role:${role.id}`,
					name: role.name,
					title: role.title,
					typeLabel: "گروه نقشی",
					roles: [
						{
							name: role.name,
							title: role.title,
							permissionIds: permissionIdsOf(role),
						},
					],
				}));

				if (orgGroups.length === 0) {
					setNote(
						"هیچ رکورد type=group ثبت نشده؛ واحدهای سازمانی و گروه‌های نقشی (نام نقش در JWT/BPMN) نمایش داده شده‌اند.",
					);
				} else {
					setNote(null);
				}

				setRows([...overview, ...operational]);
			} catch (err: any) {
				if (!cancelled) {
					setError(err?.message || "دریافت نمای گروه‌ها انجام نشد.");
					setRows([]);
				}
			} finally {
				if (!cancelled) setLoading(false);
			}
		})();
		return () => {
			cancelled = true;
		};
	}, []);

	return (
		<Card>
			<CardHeader>
				<CardTitle>نمای گروه‌ها، نقش‌های عضو و کارکرد</CardTitle>
			</CardHeader>
			<CardContent className="px-0">
				{note && (
					<p className="border-b px-6 py-3 text-sm text-muted-foreground">
						{note}
					</p>
				)}
				{loading ? (
					<div className="px-6 py-4">
						<Spinner label="در حال ساخت نمای گروه‌ها..." size="sm" />
					</div>
				) : error ? (
					<p className="px-6 py-4 text-destructive" role="alert">
						{error}
					</p>
				) : (
					<Table slotProps={{ root: { className: "rounded-none border-x-0" } }}>
						<TableHeader>
							<TableRow className="whitespace-nowrap">
								<TableHead className="w-16">ردیف</TableHead>
								<TableHead className="w-28">نوع</TableHead>
								<TableHead className="w-48">گروه / واحد</TableHead>
								<TableHead className="w-40">شناسه</TableHead>
								<TableHead className="w-56">نقش‌های عضو</TableHead>
								<TableHead>کارکرد نقش‌ها (صفحه / فرایند)</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{rows.length > 0 ? (
								rows.map((row, index) => (
									<TableRow key={row.id}>
										<TableCell>{index + 1}</TableCell>
										<TableCell>{row.typeLabel}</TableCell>
										<TableCell>{row.title}</TableCell>
										<TableCell className="font-mono text-xs">
											{row.name}
										</TableCell>
										<TableCell className="max-w-xs whitespace-normal text-sm leading-6">
											{row.roles.length > 0
												? row.roles
														.map((role) => role.title || role.name)
														.join("، ")
												: "—"}
										</TableCell>
										<TableCell className="max-w-2xl whitespace-normal text-sm leading-6">
											{row.roles.length > 0 ? (
												<ul className="list-disc space-y-1 pr-4">
													{row.roles.map((role) => (
														<li key={role.name}>
															{roleWorkSummary(
																role,
																presenceByRole,
																permissionsById,
															)}
														</li>
													))}
												</ul>
											) : (
												"نقش عضوی از روی کاربران این گروه پیدا نشد"
											)}
										</TableCell>
									</TableRow>
								))
							) : (
								<TableRow>
									<TableCell colSpan={100}>هیچ موردی یافت نشد.</TableCell>
								</TableRow>
							)}
						</TableBody>
					</Table>
				)}
			</CardContent>
		</Card>
	);
}

export { GroupsRolesOverviewTable };
