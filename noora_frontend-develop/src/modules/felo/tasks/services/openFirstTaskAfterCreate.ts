import { TaskKind } from "../enums/TaskKind";
import { Task } from "../models/Task";
import { claimTask } from "./claimTask";
import { getMyNextTask } from "./getMyNextTask";

function wait(ms: number) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * After creating a process instance, always open the first actionable task.
 * Retries briefly (task docs can lag create) and claims candid tasks.
 * Preference: never dump the user back to the inbox to reopen manually.
 */
async function openFirstTaskAfterCreate(
	instanceId: string,
): Promise<Task | undefined> {
	for (let attempt = 0; attempt < 6; attempt++) {
		const nextTask = await getMyNextTask(instanceId).catch(() => undefined);
		if (nextTask) {
			if (nextTask.kind === TaskKind.Candid) {
				try {
					await claimTask(nextTask.taskId);
				} catch (error) {
					console.log(error);
				}
			}
			return nextTask;
		}
		await wait(250 * (attempt + 1));
	}
	return undefined;
}

function firstTaskRoute(task: Task | undefined): string | undefined {
	return task ? `/dashboard/tasks/${task.taskId}` : undefined;
}

export { firstTaskRoute, openFirstTaskAfterCreate };
