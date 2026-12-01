import { Process } from "../models/Process";
import { ProcessStage } from "../models/ProcessStage";
import {
	formatStageActorLabels,
	isAdminVisibleUserTask,
} from "./extractStageActors";

/**
 * Format all role sources on a stage for the process-steps column.
 * Sources: candidate.groups/users, static assignee, Assignees.* / owner / SamplerId.
 */
function formatStageCandidates(
	stage: ProcessStage,
	titleByName?: Map<string, string> | Record<string, string>,
	process?: Pick<Process, "key" | "starters">,
): string {
	if (!process) {
		const groups = stage.candidate?.groups?.filter(Boolean) ?? [];
		const users = stage.candidate?.users?.filter(Boolean) ?? [];
		const resolve = (name: string) => {
			if (!titleByName) return name;
			if (titleByName instanceof Map) return titleByName.get(name) || name;
			return titleByName[name] || name;
		};
		const parts = [...groups.map(resolve), ...users];
		return parts.length > 0 ? parts.join("، ") : "-";
	}

	return formatStageActorLabels(stage, process, titleByName);
}

export { formatStageCandidates, isAdminVisibleUserTask };
