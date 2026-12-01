import { ProcessStage } from "../models/ProcessStage";

/** User-task stages shown in admin process step tables. */
function isAdminVisibleUserTask(stage: ProcessStage): boolean {
	return (
		stage.type === "activity" &&
		stage.subType === "user-task" &&
		!stage.name.includes("فیلد")
	);
}

/**
 * Format candidate.groups/users for display.
 * `titleByName` maps group/role `name` → Persian `title`.
 */
function formatStageCandidates(
	stage: ProcessStage,
	titleByName?: Map<string, string> | Record<string, string>,
): string {
	const candidate = stage.candidate;
	const groups = candidate?.groups?.filter(Boolean) ?? [];
	const users = candidate?.users?.filter(Boolean) ?? [];

	const resolve = (name: string) => {
		if (!titleByName) return name;
		if (titleByName instanceof Map) return titleByName.get(name) || name;
		return titleByName[name] || name;
	};

	const parts: string[] = [];
	for (const group of groups) {
		parts.push(resolve(group));
	}
	for (const user of users) {
		parts.push(user);
	}

	return parts.length > 0 ? parts.join("، ") : "-";
}

export { formatStageCandidates, isAdminVisibleUserTask };
