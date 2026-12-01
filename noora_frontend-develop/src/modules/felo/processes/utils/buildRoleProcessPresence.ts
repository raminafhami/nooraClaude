import { Process } from "../models/Process";
import {
	collectProcessActorIndex,
	isAdminVisibleUserTask,
	PROCESS_START_STEP,
} from "./extractStageActors";

export type RoleProcessPresenceItem = {
	processKey: string;
	processName: string;
	stageNames: string[];
};

export type RoleIdentity = {
	name: string;
	title?: string;
};

/**
 * For each role `name`, list processes/steps where that role appears via
 * candidate.groups, Assignees.* mapping, owner→starter, SamplerId, or
 * stage title containing the role title.
 */
function buildRoleProcessPresence(
	processes: Process[],
	roles?: RoleIdentity[],
): Map<string, RoleProcessPresenceItem[]> {
	const byRole = new Map<string, RoleProcessPresenceItem[]>();

	const push = (
		roleName: string,
		process: Process,
		stageNames: string[],
	) => {
		if (stageNames.length === 0) return;
		const items = byRole.get(roleName) ?? [];
		const existing = items.find((x) => x.processKey === process.key);
		if (existing) {
			for (const name of stageNames) {
				if (!existing.stageNames.includes(name)) {
					existing.stageNames.push(name);
				}
			}
		} else {
			items.push({
				processKey: process.key,
				processName: process.name,
				stageNames: [...stageNames],
			});
			byRole.set(roleName, items);
		}
	};

	for (const process of processes) {
		const index = collectProcessActorIndex(process);

		for (const [roleName, stageNames] of index) {
			push(roleName, process, stageNames);
		}

		// Title-in-stage-name heuristic for catalog roles (e.g. «مدیرعامل» in step title)
		if (roles?.length) {
			for (const role of roles) {
				if (!role.title || role.title.length < 2) continue;
				const matched: string[] = [];
				for (const stage of process.stages ?? []) {
					if (!isAdminVisibleUserTask(stage)) continue;
					if (stage.name.includes(role.title)) {
						matched.push(stage.name);
					}
				}
				if (matched.length) push(role.name, process, matched);
			}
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

export {
	PROCESS_START_STEP,
	buildRoleProcessPresence,
	formatRoleProcessPresence,
};
