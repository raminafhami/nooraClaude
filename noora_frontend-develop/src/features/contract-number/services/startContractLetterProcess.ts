import { ContractNumber } from "@/contract-number/models/ContractNumber";
import { buildContractIcParameters } from "@/contract-number/utils/buildContractIcParameters";
import { addWatcherToInstance } from "@/felo/instances/services/addWatcherToInstance";
import { createInstance } from "@/felo/instances/services/createInstance";
import { getInstanceById } from "@/felo/instances/services/getInstanceById";
import { setStageOfInstance } from "@/felo/instances/services/setStageOfInstance";
import getProcessByKey from "@/felo/processes/services/getProcessByKey";
import { TaskSubmitType } from "@/felo/tasks/enums/TaskSubmitType";
import { Task } from "@/felo/tasks/models/Task";
import { openFirstTaskAfterCreate } from "@/felo/tasks/services/openFirstTaskAfterCreate";
import { submitTask } from "@/felo/tasks/services/submitTask";

const IC_PROCESS_KEY = "Inspection_Case_IC";

type StartContractLetterResult = {
	instanceId: string;
	task: Task;
};

/**
 * Start IC for a contract letter: create instance, auto-complete InitialForm,
 * return the InformationFormByExpert task (تکمیل اطلاعات).
 */
async function startContractLetterProcess({
	contract,
	userId,
	userGroups,
	branchId,
}: {
	contract: ContractNumber;
	userId: string;
	userGroups: string[];
	branchId?: string | null;
}): Promise<StartContractLetterResult> {
	const process = await getProcessByKey(IC_PROCESS_KEY);
	if (!process) {
		throw new Error("فرایند بازرسی IC یافت نشد.");
	}

	const ownerGroup =
		process.starters.groups.find((group) => userGroups.includes(group)) ??
		process.starters.groups.at(0) ??
		null;

	const parameters: Record<string, unknown> = {
		ownerGroup,
		...buildContractIcParameters(contract, { branchId }),
	};

	const createdInstance = await createInstance({
		processId: process.id,
		parameters,
		cnId: contract.id,
	});

	const watch = addWatcherToInstance(createdInstance.id, userId);
	const stage = getInstanceById(createdInstance.id).then((instance) => {
		const firstPhase = instance.processPhases?.at(0);
		if (firstPhase) return setStageOfInstance(instance.id, firstPhase.name);
	});
	const initialUpdates = await Promise.allSettled([watch, stage]);
	for (const update of initialUpdates) {
		if (update.status === "rejected") console.error(update.reason);
	}

	let nextTask = await openFirstTaskAfterCreate(createdInstance.id);
	if (!nextTask) {
		throw new Error(
			"درخواست ایجاد شد ولی تسک اول آماده نبود؛ از کارهای من باز کنید.",
		);
	}

	// Auto-advance past InitialForm into InformationFormByExpert.
	if (nextTask.key === "InitialForm") {
		await submitTask({
			instanceId: createdInstance.id,
			taskId: nextTask.taskId,
			taskKey: nextTask.key,
			status: TaskSubmitType.Complete,
			data: {
				CaseType: parameters.CaseType ?? "official",
				Assignees: parameters.Assignees ?? {},
			},
		});

		nextTask = await openFirstTaskAfterCreate(createdInstance.id);
		if (!nextTask) {
			throw new Error(
				"مرحله اول تکمیل شد ولی تسک تکمیل اطلاعات آماده نبود.",
			);
		}
	}

	return { instanceId: createdInstance.id, task: nextTask };
}

export { startContractLetterProcess };
export type { StartContractLetterResult };
