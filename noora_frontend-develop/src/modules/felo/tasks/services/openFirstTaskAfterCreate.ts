import { TaskKind } from "../enums/TaskKind";
import { Task } from "../models/Task";
import { claimTask } from "./claimTask";
import { getMyCandidateTasks } from "./getMyCandidateTasks";
import { getMyNextTask } from "./getMyNextTask";
import { getMyTodoTasks } from "./getMyTodoTasks";

function wait(ms: number) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

async function findTaskForInstance(
	instanceId: string,
): Promise<Task | undefined> {
	const fromInbox = await getMyNextTask(instanceId).catch(() => undefined);
	if (fromInbox) return fromInbox;

	const filters = { processInstanceId: instanceId };

	const fromTodo = await getMyTodoTasks({ filters }).catch(() => undefined);
	const todoHit = fromTodo?.at(0);
	if (todoHit) return todoHit;

	const fromCandidate = await getMyCandidateTasks({ filters }).catch(
		() => undefined,
	);
	return fromCandidate?.at(0);
}

/**
 * After creating a process instance, always open the first actionable task.
 * Retries briefly (task docs can lag create) and claims candid tasks.
 * Preference: never dump the user back to the inbox to reopen manually.
 */
async function openFirstTaskAfterCreate(
	instanceId: string,
): Promise<Task | undefined> {
	for (let attempt = 0; attempt < 8; attempt++) {
		const nextTask = await findTaskForInstance(instanceId);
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
