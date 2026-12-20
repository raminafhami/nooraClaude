import { getInstances } from "@/felo/instances/services/getInstances";
import { updateInstanceData } from "@/felo/instances/services/updateInstanceData";
import type { Task } from "@/felo/tasks/models/Task";
import type { InvoicePaymentRequests } from "@/inspection/models/InvoicePaymentRequest";

import type { CaseData } from "../../../models/CaseData";
import { ids } from "../../../models/Ids";

export async function saveCaseVoucherNumber(
	task: Task,
	cases: CaseData[],
	voucherNo: string,
) {
	const instances = await getInstances({
		filters: [{ name: "_id", value: cases.map((item) => item.instanceId) }],
		props: ["InvoicePaymentRequests"],
	});

	if (instances.length !== cases.length) {
		throw new Error("پرونده‌های مرتبط با ثبت وصول پیدا نشدند.");
	}

	await Promise.all(
		instances.map(async (instance) => {
			const requests: InvoicePaymentRequests =
				instance.parameters?.InvoicePaymentRequests ?? [];
			const matching = requests.find((request) => request.instanceId === task.instanceId);
			if (!matching || matching.payment?.voucherNo === voucherNo) return;

			await updateInstanceData(instance.id, {
				InvoicePaymentRequests: requests.map((request) =>
					request !== matching
						? request
						: {
								...request,
								payment: {
									...request.payment,
									paymentDate: request.payment?.paymentDate ?? task.data[ids.paymentDate],
									voucherNo,
								},
							},
				),
			});
		}),
	);
}
