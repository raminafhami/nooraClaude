/**
 * Menu allowlist shared by the live nav and the admin roles table.
 * Keep `groups` in sync with what `getNavItems` exposes.
 */
export type NavPageAccessEntry = {
	label: string;
	url: string;
	/** Empty = visible to every logged-in user (same as navService). */
	groups: string[];
};

export const NAV_PAGE_ACCESS_CATALOG: NavPageAccessEntry[] = [
	{ label: "داشبورد", url: "/dashboard", groups: [] },
	{ label: "کارتابل من", url: "/dashboard/tasks", groups: [] },
	{ label: "گزارش‌ها", url: "/dashboard/inspection", groups: [] },
	{
		label: "وصول",
		url: "/dashboard/collection",
		groups: [
			"coi-expert",
			"coi-admin",
			"ic-expert",
			"ic-manager",
			"coi-manager",
		],
	},
	{ label: "مالی", url: "/dashboard/financial", groups: [] },
	{ label: "مخاطبین", url: "/dashboard/contacts", groups: [] },
	{ label: "ادمین", url: "/dashboard/admin", groups: ["system-admin"] },
	{
		label: "منابع انسانی",
		url: "/dashboard/hr-management",
		groups: ["hr-manager", "training-manager"],
	},
	{
		label: "انبار",
		url: "/dashboard/storage",
		groups: ["system-admin", "storeroom-management", "property-manage"],
	},
	{
		label: "تضمین کیفیت",
		url: "/dashboard/procedure",
		groups: ["system-admin", "qa-manager", "ceo", "admins"],
	},
	{ label: "تسک ها", url: "/dashboard/tasks-list", groups: [] },
	{
		label: "مدیریت",
		url: "/dashboard/management",
		groups: ["system-admin", "hr-manager", "stakeholders-management"],
	},
	{ label: "دبیرخانه", url: "/dashboard/secretariat", groups: [] },
	{
		label: "نمودارها",
		url: "/dashboard/charts",
		groups: ["system-admin", "ceo", "hr-manager"],
	},
];

/** Subjects that unlock nav pages beyond the group allowlist (dashboardAccess). */
export const NAV_PAGE_PERMISSION_SUBJECTS: Record<string, string[]> = {
	"/dashboard/admin": ["user_group", "permission"],
	"/dashboard/charts": ["performance_report"],
};

function roleSeesNavPage(
	roleName: string,
	page: NavPageAccessEntry,
	permissionSubjects?: Set<string> | string[],
): boolean {
	if (roleName === "system-admin" || roleName === "super-admin") {
		return true;
	}
	if (!page.groups || page.groups.length === 0) {
		return true;
	}
	if (page.groups.includes(roleName)) {
		return true;
	}

	const subjects = permissionSubjects
		? permissionSubjects instanceof Set
			? permissionSubjects
			: new Set(permissionSubjects)
		: null;
	if (subjects && subjects.size > 0) {
		const unlockSubjects = NAV_PAGE_PERMISSION_SUBJECTS[page.url] ?? [];
		if (unlockSubjects.some((subject) => subjects.has(subject))) {
			return true;
		}
	}

	return false;
}

function getAccessibleNavPagesForRole(
	roleName: string,
	permissionSubjects?: Set<string> | string[],
): NavPageAccessEntry[] {
	return NAV_PAGE_ACCESS_CATALOG.filter((page) =>
		roleSeesNavPage(roleName, page, permissionSubjects),
	);
}

function formatAccessibleNavPages(
	roleName: string,
	permissionSubjects?: Set<string> | string[],
): string {
	const pages = getAccessibleNavPagesForRole(roleName, permissionSubjects);
	return pages.length > 0 ? pages.map((p) => p.label).join("، ") : "-";
}

export {
	formatAccessibleNavPages,
	getAccessibleNavPagesForRole,
	roleSeesNavPage,
};
