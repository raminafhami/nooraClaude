import { Instance } from "@/felo/instances/models/Instance";
import { TaskKind } from "@/felo/tasks/enums/TaskKind";
import { TaskStatus } from "@/felo/tasks/enums/TaskStatus";
import { TaskSubmitType } from "@/felo/tasks/enums/TaskSubmitType";
import { Task } from "@/felo/tasks/models/Task";
import { claimTask } from "@/felo/tasks/services/claimTask";
import { getTasks } from "@/felo/tasks/services/getTasks";
import {
	firstTaskRoute,
	openFirstTaskAfterCreate,
} from "@/felo/tasks/services/openFirstTaskAfterCreate";
import { submitTask } from "@/felo/tasks/services/submitTask";

type ResumeContractLetterResult = {
	task: Task;
	route: string;
};

/**
 * Resume a held contract-letter IC instance and open its next actionable task.
 */
async function resumeContractLetterProcess(
	instance: Instance,
): Promise<ResumeContractLetterResult> {
	const heldTasks = await getTasks({
		filters: {
			processInstanceId: instance.id,
			status: TaskStatus.OnHold,
		},
	});

	const heldTask = heldTasks[0];
	if (!heldTask) {
		throw new Error("تسک متوقف‌شده‌ای برای این نامه یافت نشد.");
	}

	await submitTask({
		instanceId: heldTask.instanceId,
		taskId: heldTask.taskId,
		taskKey: heldTask.key,
		status: TaskSubmitType.Resume,
		data: {},
	});

	let nextTask = await openFirstTaskAfterCreate(instance.id);
	if (!nextTask) {
		// Resume already flipped the held task to todo; claim/open it directly.
		const todoTasks = await getTasks({
			filters: {
				processInstanceId: instance.id,
				status: TaskStatus.Todo,
			},
		});
		nextTask = todoTasks.find((task) => task.taskId === heldTask.taskId);
		if (nextTask?.kind === TaskKind.Candid) {
			try {
				await claimTask(nextTask.taskId);
			} catch (error) {
				console.error(error);
			}
		}
	}

	if (!nextTask) {
		throw new Error("پس از شروع فرایند، تسک قابل اقدام یافت نشد.");
	}

	const route = firstTaskRoute(nextTask);
	if (!route) {
		throw new Error("مسیر تسک نامه نامعتبر است.");
	}

	return { task: nextTask, route };
}

export { resumeContractLetterProcess };
export type { ResumeContractLetterResult };
