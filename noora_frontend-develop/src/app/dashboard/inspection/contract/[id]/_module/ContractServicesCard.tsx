"use client";

import { FaListCheck, FaPenToSquare } from "react-icons/fa6";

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
import { InspectionContractDialog } from "@/contract-number/components/InspectionContractDialog";
import {
	payers,
	scopeGroups,
	serviceMethods,
	serviceTypes,
} from "@/contract-number/components/ContractServicesFields";
import { ContractNumber } from "@/contract-number/models/ContractNumber";
import { InstanceCreateWidget } from "@/felo/instances/components/InstanceCreateWidget";
import { currencyOptions } from "@/enums/Currency";
import { caseTypes } from "@/inspection/models/CaseType";

/** Temporary: hide «ویرایش موارد» in contract runnable requests. Set true to restore. */
const SHOW_CONTRACT_EDIT_SERVICES = false;

export function ContractServicesCard({
	contract,
	onChange,
}: {
	contract: ContractNumber;
	onChange: () => void;
}) {
	const dialogs = useDialogs();
	const services = contract.inspection?.services ?? [];
	const scope = contract.inspection?.scope ?? [];
	const scopeLabels = scopeGroups
		.flatMap(({ options }) => options)
		.filter(([key]) => scope.includes(key))
		.map(([, label]) => label);
	const showServicesNav =
		!!contract.inspection &&
		(SHOW_CONTRACT_EDIT_SERVICES || services.length === 0);

	async function edit(serviceId?: string) {
		const result = await dialogs.open(InspectionContractDialog, {
			contract,
			section: "services",
			serviceId,
		});
		if (result) onChange();
	}

	return (
		<Card>
			<CardHeader className="p-5" orientation="horizontal">
				<CardTitle className="text-sm">
					<CardIcon className="size-8">
						<FaListCheck />
					</CardIcon>
					درخواست‌های قابل اجرا
				</CardTitle>
				{showServicesNav && (
					<CardNav>
						<Button size="sm" variant="outline" onClick={() => edit()}>
							<FaPenToSquare />
							{services.length ? "ویرایش موارد" : "افزودن خدمات"}
						</Button>
					</CardNav>
				)}
			</CardHeader>
			<CardContent className="space-y-4 px-5 pb-5">
				<InstanceCreateWidget contract={contract} />
				{services.length ? (
					<div className="space-y-2">
						{services.map((service) => {
							const type = serviceTypes.find(
								({ value }) => value === service.type,
							)?.label;
							const method = serviceMethods.find(
								({ value }) => value === service.method,
							)?.label;
							const requestType = caseTypes.find(
								({ value }) => value === service.requestType,
							)?.label;
							const currency = currencyOptions.find(
								({ value }) => value === service.currency,
							)?.label;
							const payer = payers.find(
								({ value }) => value === service.payer,
							)?.label;
							const [wholeAmount, fraction] = service.amount.split(".");
							const grouped = wholeAmount.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
							const amount = fraction ? `${grouped}.${fraction}` : grouped;
							return (
								<div
									key={service.id}
									className="grid grid-cols-2 items-center gap-4 rounded-xl border bg-gradient-to-l from-teal-50/80 to-background px-4 py-3 text-xs sm:grid-cols-4 xl:grid-cols-5"
								>
									<div className="space-y-1">
										<div className="text-muted-foreground">نوع درخواست</div>
										<div>
											{type} {method && `(${method})`}
										</div>
										{requestType && (
											<div className="text-muted-foreground">{requestType}</div>
										)}
									</div>
									<div className="space-y-1">
										<div className="text-muted-foreground">
											تعداد روز بازرسی
										</div>
										<div>
											Loading {service.loadingDays} · PSI {service.psiDays}
										</div>
									</div>
									<div className="space-y-1">
										<div className="text-muted-foreground">قیمت</div>
										<div>
											<bdi>{amount}</bdi> {currency}
										</div>
									</div>
									<div className="space-y-1">
										<div className="text-muted-foreground">پرداخت توسط</div>
										<div>{payer}</div>
									</div>
									<Button
										className="col-span-2 sm:col-span-1 xl:justify-self-end"
										size="sm"
										variant="outline"
										onClick={() => edit(service.id)}
									>
										<FaPenToSquare /> ویرایش درخواست
									</Button>
								</div>
							);
						})}
					</div>
				) : null}
				{scopeLabels.length > 0 && (
					<div className="space-y-2">
						<h3 className="text-sm font-medium">محدودهٔ بازرسی و خروجی‌ها</h3>
						<p className="text-sm text-muted-foreground">
							{scopeLabels.join("، ")}
						</p>
					</div>
				)}
			</CardContent>
		</Card>
	);
}
