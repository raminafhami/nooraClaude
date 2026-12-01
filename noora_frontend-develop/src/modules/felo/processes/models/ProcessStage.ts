import { ProcessStarters } from "./ProcessStarters";

interface ProcessStage {
	id: string;
	key: string;
	name: string;
	dueDate?: string | null;
	subType: string;
	type: string;
	/** BPMN candidate groups/users for this user-task stage */
	candidate?: ProcessStarters;
	assignee?: string | null;
}

export type { ProcessStage };
