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
	/** Sequence-flow targets (and primary gateway next). */
	nextStages?: string[];
	/** Exclusive-gateway branches; used with nextStages for flow order. */
	conditionsExp?: Array<{
		expression?: string;
		name?: string;
		onTrueNextStage?: string;
	}>;
}

export type { ProcessStage };
