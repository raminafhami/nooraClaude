"use client";

import { memo, ReactNode, useEffect, useState } from "react";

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
	{ key: ids.bankLetterDate },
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
	return value == null || (typeof value === "string" && value.trim() === "");
}

export const PageBankLetter = memo(function PageBankLetter({
	editor = <EditBankLetter />,
}: {
	editor?: ReactNode;
}): ReactNode {
	const { instance, onInstanceUpdate } = useInspectionContext();
	const { id, parameters } = instance;

	const [isLoading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		let active = true;
		(async () => {
			setLoading(true);
			setError(null);
			try {
				const result = await getInstanceById(id, bankLetterKeys);
				if (active && result.parameters) {
					onInstanceUpdate(result.parameters);
				}
			} catch (err) {
				if (active) {
					console.error(err);
					setError("اطلاعات پرونده برای ویرایش نامه دریافت نشد.");
				}
			} finally {
				if (active) setLoading(false);
			}
		})();
		return () => {
			active = false;
		};
	}, [id, onInstanceUpdate]);

	const hasBankIdentity =
		!isMissing(parameters?.[ids.bankName]) &&
		!isMissing(parameters?.[ids.bankBranch]);
	const missingLabels = templateKeysAndLabels.flatMap(({ key, label }) =>
		label && isMissing(parameters?.[key]) ? [label] : [],
	);

	if (isLoading) return <Loading size="sm">در حال دریافت اطلاعات...</Loading>;

	return (
		<div className="space-y-6">
			{error ? (
				<DestructiveAlert>
					<AlertDescription>{error}</AlertDescription>
				</DestructiveAlert>
			) : (
				missingLabels.length > 0 && (
					<p className="text-sm text-muted-foreground">
						{`اطلاعات تکمیل‌نشدهٔ نامه (${missingLabels.join("، ")})`}
					</p>
				)
			)}
			<div className="grid min-w-0 items-start gap-8 2xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
				<div className="min-w-0 space-y-3">
					<BankLetterDisplay canExport={!error && hasBankIdentity} />
					{!error && !hasBankIdentity && (
						<p className="text-sm text-muted-foreground">
							برای دانلود و چاپ، نام بانک و شعبه را ثبت کنید.
						</p>
					)}
				</div>
				{!error && editor}
			</div>
		</div>
	);
});
