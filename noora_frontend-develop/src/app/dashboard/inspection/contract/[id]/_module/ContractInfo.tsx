"use client";

import moment from "jalali-moment";
import dynamic from "next/dynamic";
import { FaInfo, FaPencil } from "react-icons/fa6";

import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardIcon,
	CardNav,
	CardTitle,
} from "@/components/ui/card";
import { useDialogs } from "@/components/ui/dialog/use-dialogs";
import {
	InspectionContractDialog,
	contractTypes,
	referenceTypes,
} from "@/contract-number/components/InspectionContractDialog";
import { currencyOptions } from "@/enums/Currency";
import { ContractNumber } from "@/contract-number/models/ContractNumber";
import { inspectionRiskLevelOptions } from "@/inspection/shared/enums/InspectionRiskLevel";
import { getUserFullname } from "@/identity/users/utils/getUserFullname";
import { asNavigationProp } from "@/utils/asNavigationProp";

const ContractNumberUpsertDialog = dynamic(() =>
	import(
		"@/contract-number/components/contract-number-upsert/ContractNumberUpsertDialog"
	).then((x) => x.ContractNumberUpsertDialog),
);

const ContractInfo = ({
	contract,
	onChange,
}: {
	contract: ContractNumber | undefined;
	onChange: () => void;
}) => {
	const dialogs = useDialogs();
	const inspection = contract?.inspection;
	const referenceType =
		referenceTypes.find(({ value }) => value === inspection?.referenceType)
			?.label ?? (inspection?.referenceType === "other" ? "سایر" : undefined);
	const risk = inspectionRiskLevelOptions.find(
		({ value }) => value === inspection?.riskLevel,
	)?.label;
	const currency = currencyOptions.find(
		({ value }) => value === inspection?.proformaCurrency,
	)?.label;
	const details = [
		["عنوان", contract?.title],
		["شماره قرارداد", contract?.cn],
		[
			"نوع بازرسی",
			contractTypes.find(({ value }) => value === inspection?.type)?.label,
		],
		["خریدار", asNavigationProp(contract?.buyerId)?.name],
		["واردکننده", inspection?.importerName],
		["مشتری", getUserFullname(asNavigationProp(contract?.customerId))],
		["شعبه", asNavigationProp(contract?.branchId)?.title],
		[
			referenceType ? `شماره مرجع (${referenceType})` : "شماره مرجع",
			inspection?.referenceNo,
		],
		["شماره ثبت سفارش", inspection?.registrationOrderNo],
		["تاریخ پروفرما", inspection?.proformaDate],
		["نام کالا", inspection?.goods?.join("، ")],
		["کد تعرفه گمرکی", inspection?.tariffCodes?.join("، ")],
		["سطح ریسک", risk],
		["ایجاد شده توسط", getUserFullname(asNavigationProp(contract?.createdBy))],
		[
			"تاریخ ایجاد",
			contract?.createdAt
				? moment(contract.createdAt).format("jYYYY/jMM/jDD")
				: undefined,
		],
	];
	const commercialDetails = [
		["شماره پروفرما", contract?.proforma],
		["شماره کوتاژ", inspection?.customsDeclarationNo],
		["گمرک نهایی مقصد", inspection?.destinationCustoms],
		["شهر محل بازرسی", inspection?.inspectionCity],
		[
			"مبلغ پروفرما",
			inspection?.proformaAmount
				? [inspection.proformaAmount, currency].filter(Boolean).join(" ")
				: undefined,
		],
	].filter(([, value]) => Boolean(value));

	return (
		<Card>
			<CardHeader className="p-5" orientation="horizontal">
				<CardTitle className="text-sm">
					<CardIcon className="size-8">
						<FaInfo />
					</CardIcon>
					اطلاعات قرارداد
				</CardTitle>

				{contract && (
					<CardNav>
						<Button
							variant="outline"
							size="sm"
							onClick={async () => {
								const result = inspection
									? await dialogs.open(InspectionContractDialog, { contract })
									: await dialogs.open(ContractNumberUpsertDialog, contract);

								if (result) {
									onChange();
								}
							}}
						>
							<FaPencil />
							ویرایش اطلاعات
						</Button>
						{!inspection && (
							<Button
								variant="outline"
								onClick={async () => {
									if (
										await dialogs.open(InspectionContractDialog, { contract })
									)
										onChange();
								}}
							>
								تکمیل اطلاعات بازرسی
							</Button>
						)}
					</CardNav>
				)}
			</CardHeader>

			<CardContent className="space-y-5 px-5 pb-5">
				<dl className="grid grid-cols-2 gap-x-5 gap-y-6 text-xs sm:grid-cols-3 xl:grid-cols-6">
					{details.map(([label, value]) => (
						<div className="min-w-0 space-y-1.5 text-right" key={label}>
							<dt className="text-muted-foreground">{label}</dt>
							<dd className="m-0 break-words leading-relaxed">
								<bdi>{value || "—"}</bdi>
							</dd>
						</div>
					))}
				</dl>
				{commercialDetails.length > 0 && (
					<dl className="grid grid-cols-2 gap-x-5 gap-y-4 border-t pt-4 text-xs sm:grid-cols-3 xl:grid-cols-6">
						{commercialDetails.map(([label, value]) => (
							<div className="min-w-0 space-y-1.5 text-right" key={label}>
								<dt className="text-muted-foreground">{label}</dt>
								<dd className="m-0 break-words leading-relaxed">
									<bdi>{value}</bdi>
								</dd>
							</div>
						))}
					</dl>
				)}
			</CardContent>
		</Card>
	);
};

export { ContractInfo };
