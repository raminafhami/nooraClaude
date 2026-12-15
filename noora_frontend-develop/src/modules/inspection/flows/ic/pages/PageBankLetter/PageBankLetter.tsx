"use client";

import { memo, useEffect, useState } from "react";

import { AlertDescription } from "@/components/ui/alert";
import { DestructiveAlert } from "@/components/ui/alert/destructive-alert";
import { getInstanceById } from "@/felo/instances/services/getInstanceById";
import { useInspectionContext } from "@/inspection/context/InspectionContext";
import { Loading } from "@/ui/Loader";

import { ids } from "../../models/Ids";
import { BankLetterDisplay } from "./BankLetterDisplay";
import { EditBankLetter } from "./EditBankLetter";

/** Fields needed to render the acceptance-letter HTML template. */
const templateKeysAndLabels: { key: string; label?: string }[] = [
	{ key: ids.buyer, label: "خریدار" },
	{ key: ids.bankBranch, label: "شعبه بانک" },
	{ key: ids.bankName, label: "بانک" },
	{ key: ids.goodsCustomTariffNos, label: "شماره تعرفه گمرکی کالاها" },
	{ key: ids.goodsDescriptions, label: "شرح کالاها" },
	{ key: ids.inspectionMethod },
	{ key: ids.proformaDate, label: "تاریخ پروفرما" },
	{ key: ids.proformaNo, label: "شماره پروفرما" },
	{ key: ids.registrationOrderDate, label: "تاریخ ثبت سفارش" },
	{ key: ids.registrationOrderNo, label: "شماره ثبت سفارش" },
];

/** Extra fields shown in the edit panel; must not block letter preview. */
const panelOnlyKeysAndLabels: { key: string; label?: string }[] = [
	{ key: ids.customName, label: "گمرک" },
];

const keysAndLabels = [...templateKeysAndLabels, ...panelOnlyKeysAndLabels];

export const bankLetterKeys = keysAndLabels.map((x) => x.key);

function isMissing(value: unknown): boolean {
	return value === undefined || value === null || value === "";
}

export const PageBankLetter = memo(function PageBankLetter(): React.ReactNode {
	const { instance, onInstanceUpdate } = useInspectionContext();

	const [isLoading, setLoading] = useState<boolean>(false);
	const [error, setError] = useState<React.ReactNode | null>(null);
	const [missingLabels, setMissingLabels] = useState<string[]>([]);

	useEffect(() => {
		(async () => {
			let data: any = instance.parameters || {};

			const incompleteData: string[] = [];
			const updateData: any = {};

			try {
				setLoading(true);
				setError(null);

				const needsFetch = keysAndLabels.some((x) => data[x.key] === undefined);
				if (needsFetch) {
					data = await getInstanceById(
						instance.id,
						keysAndLabels.map((x) => x.key),
					).then((next) => ({
						...(instance.parameters || {}),
						...(next.parameters || {}),
					}));
				}

				keysAndLabels.forEach((item) => {
					if (data[item.key] !== undefined) {
						updateData[item.key] = data[item.key];
					}
				});

				templateKeysAndLabels.forEach((item) => {
					if (item.label && isMissing(data[item.key])) {
						incompleteData.push(item.label);
					}
				});

				if (Object.keys(updateData).length !== 0) {
					onInstanceUpdate(updateData);
				}

				setMissingLabels(incompleteData);
			} catch (err: any) {
				console.error(err);
				setError(err.message || "Something went wrong.");
			} finally {
				setLoading(false);
			}
		})();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const hasBankIdentity =
		!isMissing(instance.parameters?.[ids.bankName]) &&
		!isMissing(instance.parameters?.[ids.bankBranch]);

	return (
		<>
			{isLoading ? (
				<Loading size="sm">در حال دریافت اطلاعات...</Loading>
			) : error ? (
				<DestructiveAlert>
					<AlertDescription>{error}</AlertDescription>
				</DestructiveAlert>
			) : !hasBankIdentity ? (
				<EditBankLetter />
			) : (
				<div className="space-y-6">
					{missingLabels.length > 0 && (
						<DestructiveAlert>
							<AlertDescription>
								{`برخی فیلدهای نامه ناقص است (${missingLabels.join("، ")}). در صورت خطا در پیش‌نمایش، از پنل ویرایش تکمیل کنید.`}
							</AlertDescription>
						</DestructiveAlert>
					)}
					{/* Vertical stack: EditBankLetter is w-full and must not crush the preview. */}
					<div className="space-y-12">
						<BankLetterDisplay />
					</div>
				</div>
			)}
		</>
	);
});
