import { Process } from "../models/Process";
import { isAdminVisibleUserTask } from "./formatStageCandidates";

export type RoleProcessPresenceItem = {
	processKey: string;
	processName: string;
	stageNames: string[];
};

/**
 * For each role/group `name`, list processes and user-task steps where
 * that name appears in stage.candidate.groups.
 */
function buildRoleProcessPresence(
	processes: Process[],
): Map<string, RoleProcessPresenceItem[]> {
	const byRole = new Map<string, RoleProcessPresenceItem[]>();

	for (const process of processes) {
		const stagesByRole = new Map<string, string[]>();

		for (const stage of process.stages ?? []) {
			if (!isAdminVisibleUserTask(stage)) continue;
			const groups = stage.candidate?.groups?.filter(Boolean) ?? [];
			for (const groupName of groups) {
				const list = stagesByRole.get(groupName) ?? [];
				if (!list.includes(stage.name)) list.push(stage.name);
				stagesByRole.set(groupName, list);
			}
		}

		for (const [roleName, stageNames] of stagesByRole) {
			const items = byRole.get(roleName) ?? [];
			items.push({
				processKey: process.key,
				processName: process.name,
				stageNames,
			});
			byRole.set(roleName, items);
		}
	}

	return byRole;
}

function formatRoleProcessPresence(
	items: RoleProcessPresenceItem[] | undefined,
): string {
	if (!items || items.length === 0) return "-";
	return items
		.map((item) => `${item.processName}: ${item.stageNames.join("، ")}`)
		.join(" | ");
}

export { buildRoleProcessPresence, formatRoleProcessPresence };
