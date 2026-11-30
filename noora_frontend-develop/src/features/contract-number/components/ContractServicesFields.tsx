import { Button } from "@/components/ui/button";
import { currencyOptions } from "@/enums/Currency";
import { caseTypes } from "@/inspection/models/CaseType";

import { InspectionService } from "../models/InspectionContract";
import { decimal, SelectField, TextField } from "./ContractFields";

export const serviceTypes = [
	{ value: "ic", label: "بازرسی IC" },
	{ value: "lc", label: "بازرسی اعتبار اسنادی (LC)" },
	{ value: "coi", label: "بازرسی COI" },
	{ value: "voc2", label: "بازرسی VOC2" },
	{ value: "loading", label: "نظارت بر بارگیری" },
];
export const serviceMethods = [
	{ value: "source", label: "مبدأ" },
	{ value: "destination", label: "مقصد" },
];
export const payers = [
	{ value: "buyer", label: "خریدار" },
	{ value: "customer", label: "مشتری" },
];
export const scopeGroups = [
	{
		title: "نوع بازرسی",
		options: [
			["pre-shipment", "بازرسی پیش از حمل"],
			["destination", "بازرسی مقصد"],
		],
	},
	{
		title: "سطح بازرسی",
		options: [
			["random", "سطح بازرسی تصادفی"],
			["complete", "سطح بازرسی کامل"],
		],
	},
	{
		title: "بازرسی کمیت",
		options: [
			["count", "شمارش تعداد بسته‌ها و اقلام"],
			["weight", "توزین وزن"],
			["shipping-docs", "مطابقت با اسناد حمل"],
		],
	},
	{
		title: "بازرسی کیفیت",
		options: [
			["visual", "بازرسی ظاهری کالا و بسته‌بندی"],
			["marking", "کنترل لیبل و علائم هشدار"],
			["lab", "نمونه‌برداری و آزمون آزمایشگاهی"],
		],
	},
	{
		title: "نظارت بر بارگیری (Loading Supervision)",
		options: [
			["loaded-goods", "تطبیق کالای بارگیری‌شده"],
			["labeling", "بررسی پلمپ و برچسب‌گذاری"],
			["container", "بازرسی و پلمپ کانتینر"],
			["port", "بازرسی در بندر"],
		],
	},
	{
		title: "گواهینامه‌ها و گزارش‌ها",
		options: [
			["ic", "گواهی بازرسی بانکی (IC)"],
			["lc", "گواهی اعتبار اسنادی (LC)"],
			["coi", "گواهی انطباق (COI)"],
			["voc2", "گواهی انطباق (VOC2)"],
			["loading-report", "گزارش نظارت بر بارگیری"],
		],
	},
];

export type ServiceDraft = Omit<
	InspectionService,
	"loadingDays" | "psiDays"
> & { loadingDays: string; psiDays: string };

export function newService(): ServiceDraft {
	return {
		id: globalThis.crypto.randomUUID(),
		type: "",
		method: "",
		requestType: "",
		amount: "",
		currency: "",
		loadingDays: "",
		psiDays: "",
		payer: "",
	};
}

export function ContractServicesFields({
	step,
	singleService,
	services,
	onServicesChange,
	scope,
	onScopeChange,
}: {
	step: number;
	singleService?: boolean;
	services: ServiceDraft[];
	onServicesChange: (services: ServiceDraft[]) => void;
	scope: string[];
	onScopeChange: (scope: string[]) => void;
}) {
	if (step > 0) {
		return (
			<div className="grid gap-3 sm:grid-cols-2">
				{scopeGroups.map(({ title, options }) => (
					<fieldset className="space-y-2 rounded-md border p-3" key={title}>
						<legend className="px-1 font-medium">{title}</legend>
						{options.map(([key, label]) => (
							<label key={key} className="flex items-center gap-2 text-sm">
								<input
									type="checkbox"
									checked={scope.includes(key)}
									onChange={(event) =>
										onScopeChange(
											event.target.checked
												? [...scope, key]
												: scope.filter((item) => item !== key),
										)
									}
								/>
								{label}
							</label>
						))}
					</fieldset>
				))}
			</div>
		);
	}

	const dayPattern = "[0-9۰-۹٠-٩]{1,6}";
	return (
		<div className="space-y-4">
			{services.map((service, index) => {
				function set(field: keyof ServiceDraft, value: string) {
					onServicesChange(
						services.map((item) =>
							item.id === service.id ? { ...item, [field]: value } : item,
						),
					);
				}
				return (
					<fieldset key={service.id} className="rounded-md border p-3">
						<legend className="px-1 font-medium">
							مورد بازرسی {(index + 1).toLocaleString("fa-IR")}
						</legend>
						<div className="grid gap-3 sm:grid-cols-2">
							<SelectField
								label="نوع بازرسی"
								value={service.type}
								options={serviceTypes}
								onChange={(value) => set("type", value)}
								required
							/>
							<SelectField
								label="نحوه بازرسی"
								value={service.method}
								options={serviceMethods}
								onChange={(value) => set("method", value)}
								required
							/>
							<SelectField
								label="نوع درخواست"
								value={service.requestType}
								options={caseTypes}
								onChange={(value) => set("requestType", value)}
								required
							/>
							<SelectField
								label="پرداخت توسط"
								value={service.payer}
								options={payers}
								onChange={(value) => set("payer", value)}
								required
							/>
							<TextField
								label="مبلغ"
								value={service.amount}
								onChange={(value) => set("amount", value)}
								pattern={decimal}
								inputMode="decimal"
								required
							/>
							<SelectField
								label="نوع ارز"
								value={service.currency}
								options={currencyOptions}
								onChange={(value) => set("currency", value)}
								required
							/>
							<TextField
								label="تعداد روز بازرسی Loading"
								value={service.loadingDays}
								onChange={(value) => set("loadingDays", value)}
								pattern={dayPattern}
								inputMode="numeric"
								required
							/>
							<TextField
								label="تعداد روز بازرسی PSI"
								value={service.psiDays}
								onChange={(value) => set("psiDays", value)}
								pattern={dayPattern}
								inputMode="numeric"
								required
							/>
						</div>
						{!singleService && (
							<Button
								className="mt-3"
								type="button"
								variant="ghost"
								onClick={() =>
									onServicesChange(
										services.filter((item) => item.id !== service.id),
									)
								}
							>
								حذف مورد
							</Button>
						)}
					</fieldset>
				);
			})}
			{!singleService && (
				<Button
					type="button"
					variant="outline"
					onClick={() => onServicesChange([...services, newService()])}
				>
					افزودن مورد بازرسی بیشتر
				</Button>
			)}
		</div>
	);
}
