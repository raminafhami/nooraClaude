import { Process } from "../models/Process";
import { ProcessStage } from "../models/ProcessStage";
import {
	labelForAssigneeSlot,
	roleNamesForAssigneeSlot,
} from "./assigneeSlotLabels";

function isAdminVisibleUserTask(stage: ProcessStage): boolean {
	return (
		stage.type === "activity" &&
		stage.subType === "user-task" &&
		!stage.name.includes("فیلد")
	);
}

export type StageActorRef = {
	/** System group/role name when known (for reverse index). */
	roleNames: string[];
	/** Human-readable labels for the process-steps column. */
	labels: string[];
	/** Static phones/ids from candidate.users or non-expression assignee. */
	users: string[];
};

const ASSIGNEE_SLOT_RE =
	/\$\[\s*data\.Assignees\.([A-Za-z0-9_]+)\.(?:id|name)\s*\]/i;
const OWNER_RE = /^\$\[\s*owner\s*\]$/i;
const SAMPLER_RE = /\$\[\s*data\.SamplerId\s*\]/i;
const GENERIC_DATA_RE = /\$\[\s*data\.([A-Za-z0-9_.]+)\s*\]/;

function uniqueStrings(values: string[]): string[] {
	const seen = new Set<string>();
	const out: string[] = [];
	for (const value of values) {
		const trimmed = value.trim();
		if (!trimmed || seen.has(trimmed)) continue;
		seen.add(trimmed);
		out.push(trimmed);
	}
	return out;
}

/**
 * Collect every role/group signal on a user-task:
 * candidate.groups/users, static assignee, Assignees.* / owner / SamplerId
 * expressions, and process candidateStarter (for `$[owner]`).
 */
function extractStageActors(
	stage: ProcessStage,
	process: Pick<Process, "key" | "starters">,
): StageActorRef {
	const roleNames: string[] = [];
	const labels: string[] = [];
	const users: string[] = [];

	const groups = stage.candidate?.groups?.filter(Boolean) ?? [];
	for (const group of groups) {
		roleNames.push(group);
		labels.push(group);
	}

	for (const user of stage.candidate?.users?.filter(Boolean) ?? []) {
		users.push(user);
		labels.push(user);
	}

	const assignee = (stage.assignee ?? "").trim();
	if (assignee) {
		const slotMatch = assignee.match(ASSIGNEE_SLOT_RE);
		if (slotMatch) {
			const slot = slotMatch[1];
			const mappedRoles = roleNamesForAssigneeSlot(slot, process.key);
			roleNames.push(...mappedRoles);
			// Avoid "مدیر" + "مدیر IC" duplication when candidateGroups already set
			if (groups.length === 0) {
				labels.push(labelForAssigneeSlot(slot));
			}
		} else if (OWNER_RE.test(assignee)) {
			const starters = process.starters?.groups?.filter(Boolean) ?? [];
			roleNames.push(...starters);
			if (groups.length === 0) {
				labels.push(
					starters.length > 0 ? starters[0] : "ایجادکننده",
				);
			} else if (!labels.includes("ایجادکننده")) {
				// groups already listed; keep owner hint only if useful
			}
		} else if (SAMPLER_RE.test(assignee)) {
			labels.push("نمونه‌بردار");
			roleNames.push("surveyors", "sampling-officer");
		} else if (assignee.startsWith("$[")) {
			const generic = assignee.match(GENERIC_DATA_RE);
			if (groups.length === 0) {
				labels.push(generic ? generic[1] : assignee);
			}
		} else {
			// static assignee (phone / user id)
			users.push(assignee);
			labels.push(assignee);
		}
	}

	return {
		roleNames: uniqueStrings(roleNames),
		labels: uniqueStrings(labels),
		users: uniqueStrings(users),
	};
}

function formatStageActorLabels(
	stage: ProcessStage,
	process: Pick<Process, "key" | "starters">,
	titleByName?: Map<string, string> | Record<string, string>,
): string {
	const actors = extractStageActors(stage, process);
	const resolve = (name: string) => {
		if (!titleByName) return name;
		if (titleByName instanceof Map) return titleByName.get(name) || name;
		return titleByName[name] || name;
	};

	const display = actors.labels.map((label) => {
		// Prefer Persian role title when the label is still a raw group name
		return resolve(label);
	});

	return display.length > 0 ? display.join("، ") : "-";
}

/** Pseudo-step label for process-level candidateStarter groups. */
const PROCESS_START_STEP = "شروع فرایند";

function collectProcessActorIndex(process: Process): Map<string, string[]> {
	const stagesByRole = new Map<string, string[]>();

	const add = (roleName: string, stageName: string) => {
		const list = stagesByRole.get(roleName) ?? [];
		if (!list.includes(stageName)) list.push(stageName);
		stagesByRole.set(roleName, list);
	};

	for (const group of process.starters?.groups?.filter(Boolean) ?? []) {
		add(group, PROCESS_START_STEP);
	}

	for (const stage of process.stages ?? []) {
		if (!isAdminVisibleUserTask(stage)) continue;
		const actors = extractStageActors(stage, process);
		for (const roleName of actors.roleNames) {
			add(roleName, stage.name);
		}
	}

	return stagesByRole;
}

export {
	PROCESS_START_STEP,
	collectProcessActorIndex,
	extractStageActors,
	formatStageActorLabels,
	isAdminVisibleUserTask,
};
