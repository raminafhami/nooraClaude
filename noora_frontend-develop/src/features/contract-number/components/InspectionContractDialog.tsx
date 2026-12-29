"use client";

import { GoodsNameSuggestions } from "@/inspection/components/GoodsNameSuggestions";
import { useState, type FormEvent, type ReactNode } from "react";
import {
	isValidTariffCode,
	TARIFF_CODE_INVALID_MESSAGE,
	TariffCodeField,
} from "@/inspection/dispatcher-category/components/TariffCodeField";
import { validateTariffCoverage } from "@/inspection/dispatcher-category/utils/tariffCode";
import { BuyerApi } from "@/buyers/models/BuyerApi";
import { Button } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { DialogProps } from "@/components/ui/dialog/use-dialogs";
import { Input } from "@/components/ui/input";
import { MaskInput } from "@/components/ui/mask-input";
import { currencyOptions } from "@/enums/Currency";
import { UserLookupApiSelect } from "@/identity/users/components/UserLookupApiSelect";
import { UserLookupApi } from "@/identity/users/models/UserLookup";
import { getUserFullname } from "@/identity/users/utils/getUserFullname";
import { DynamicLink } from "@/components/ui/dynamic-link";
import { asNavigationProp } from "@/utils/asNavigationProp";
import { getDynamicUrl } from "@/utils/url/getDynamicUrl";

import { ContractNumber } from "../models/ContractNumber";
import { InspectionContract } from "../models/InspectionContract";
import { createContractNumber } from "../services/createContractNumber";
import { getContractNumbers } from "../services/getContractNumbers";
import { updateContractNumber } from "../services/updateContractNumebr";
import {
	normalizeNumber,
	SelectField,
	TextField,
} from "./ContractFields";
import { BuyerSelect } from "./contract-number-upsert/BuyerSelect";
import {
	ContractServicesFields,
	ServiceDraft,
	newService,
} from "./ContractServicesFields";

function composeContractTitle(
	buyer: BuyerApi | null | undefined,
	customer: UserLookupApi | null | undefined,
	referenceNo: string | null | undefined,
) {
	return [buyer?.name, getUserFullname(customer), referenceNo]
		.map((part) => part?.trim())
		.filter(Boolean)
		.join(" - ");
}

const emptyInspection: InspectionContract = {
	type: "",
	referenceNo: "",
	referenceType: "",
	customsDeclarationNo: "",
	registrationOrderNo: "",
	proformaDate: "",
	destinationCustoms: "",
	inspectionCity: "",
	goods: [],
	tariffCodes: [],
	proformaAmount: "",
	proformaCurrency: "",
};

export const contractTypes = [
	{ value: "goods", label: "کالا" },
	{ value: "agri", label: "فله غلات و روغن‌های گیاهی (Agri)" },
	{ value: "petroleum", label: "فله مواد نفتی و پتروشیمی" },
	{ value: "physical", label: "بازرسی فیزیکی" },
	{ value: "vehicle-type-approval", label: "تأیید نوع خودرو" },
	{ value: "cop", label: "حین ساخت و ادواری (COP)" },
];
export const referenceTypes = [
	{ value: "proforma", label: "شماره پروفرما" },
	{ value: "registration", label: "شماره سفارش" },
	{ value: "lc", label: "LC" },
];
function ListField({
	label,
	items,
	onChange,
	pending,
	onPendingChange,
}: {
	label: string;
	items: string[];
	onChange: (items: string[]) => void;
	pending: string;
	onPendingChange: (value: string) => void;
}) {
	const value = pending.trim();
	const valid = value && !items.includes(value);
	function add() {
		if (!valid) return;
		onChange([...items, value]);
		onPendingChange("");
	}
	return (
		<div className="grid content-start gap-2 text-sm">
			<label>
				<span>{label} <span className="text-red-600">*</span></span>
				<GoodsNameSuggestions value={pending} onPick={onPendingChange}>
					<Input
						className="mt-2"
						value={pending}
						autoComplete="off"
						onChange={(event) => onPendingChange(event.target.value)}
						onKeyDown={(event) => {
							if (event.key === "Enter") {
								event.preventDefault();
								add();
							}
						}}
					/>
				</GoodsNameSuggestions>
			</label>
			<Button
				type="button"
				variant="outline"
				size="sm"
				disabled={!valid}
				data-testid="add-goods-item"
				onClick={add}
			>
				افزودن مورد
			</Button>
			{items.map((item) => (
				<div
					className="flex items-center justify-between gap-2 rounded border px-2"
					key={item}
				>
					<span>{item}</span>
					<Button
						size="sm"
						type="button"
						variant="ghost"
						aria-label={`حذف ${item}`}
						onClick={() => onChange(items.filter((entry) => entry !== item))}
					>
						حذف
					</Button>
				</div>
			))}
		</div>
	);
}

type Payload = {
	contract?: ContractNumber;
	initial?: Partial<ContractNumber>;
	section?: "services";
	serviceId?: string;
};

export function InspectionContractDialog({
	open,
	onClose,
	payload,
}: DialogProps<Payload | undefined, ContractNumber | undefined>) {
	const contract = payload?.contract;
	const initial = contract ?? payload?.initial;
	const serviceMode = payload?.section === "services";
	const serviceId = serviceMode ? payload?.serviceId : undefined;
	const [step, setStep] = useState(0);
	const [dialogContainer, setDialogContainer] = useState<HTMLDivElement | null>(
		null,
	);
	const [buyer, setBuyer] = useState<BuyerApi | null>(
		asNavigationProp(initial?.buyerId) ?? null,
	);
	const [customer, setCustomer] = useState<UserLookupApi | undefined>(
		asNavigationProp(initial?.customerId),
	);
	const [proforma, setProforma] = useState(initial?.proforma ?? "");
	const [inspection, setInspection] = useState({
		...emptyInspection,
		referenceNo: initial?.proforma ?? "",
		...contract?.inspection,
		goods: contract?.inspection?.goods ?? [],
		tariffCodes: contract?.inspection?.tariffCodes ?? [],
		referenceType:
			contract?.inspection?.referenceType === "other"
				? ""
				: (contract?.inspection?.referenceType ?? (initial?.proforma ? "proforma" : "")),
	});
	const [services, setServices] = useState<ServiceDraft[]>(() =>
		contract?.inspection?.services?.length
			? contract.inspection.services
					.filter((item) => !serviceId || item.id === serviceId)
					.map((item) => ({
						...item,
						loadingDays: String(item.loadingDays),
						psiDays: String(item.psiDays),
					}))
			: serviceMode
				? [newService()]
				: [],
	);
	const [scope, setScope] = useState(contract?.inspection?.scope ?? []);
	const [pendingGoodsItem, setPendingGoodsItem] = useState("");
	const [pendingTariffCode, setPendingTariffCode] = useState("");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");
	const [duplicateContract, setDuplicateContract] =
		useState<ContractNumber | null>(null);
	const steps = serviceMode
		? [
				"خدمات و شرایط مالی",
				...(serviceId ? [] : ["محدودهٔ بازرسی و خروجی‌ها"]),
			]
		: ["اطلاعات قرارداد و کالا"];

	function setField<K extends keyof InspectionContract>(
		key: K,
		value: InspectionContract[K],
	) {
		setInspection((previous) => ({ ...previous, [key]: value }));
		if (key === "referenceNo") {
			setDuplicateContract(null);
		}
	}

	const composedTitle = composeContractTitle(
		buyer,
		customer,
		inspection.referenceNo,
	);

	async function findDuplicateByReference(
		referenceNo: string,
	): Promise<ContractNumber | null> {
		const matches = await getContractNumbers({
			filters: { "inspection.referenceNo": referenceNo },
			populate: ["buyerId", "customerId"],
		});
		return (
			matches.find((item) => item.id !== contract?.id && !item.isDeleted) ??
			null
		);
	}

	function commitPendingLists(details: InspectionContract):
		| { goods: string[]; tariffCodes: string[] }
		| { error: string } {
		const goodsPending = pendingGoodsItem.trim();
		const tariffPending = pendingTariffCode.trim();
		let goods = details.goods.map((name) => name.trim());
		let tariffCodes = details.tariffCodes;
		if (goodsPending && !goods.includes(goodsPending)) {
			goods = [...goods, goodsPending];
		}
		if (tariffPending) {
			if (!isValidTariffCode(tariffPending)) {
				return { error: TARIFF_CODE_INVALID_MESSAGE };
			}
			if (!tariffCodes.includes(tariffPending)) {
				tariffCodes = [...tariffCodes, tariffPending];
			}
		}
		if (!goods.length || goods.some((name) => !name.replace(/[\s\u200b-\u200f\ufeff]/g, ""))) {
			return { error: "نام کالا را وارد کنید." };
		}
		if (!tariffCodes.length) {
			return { error: "حداقل یک کد تعرفه گمرکی وارد کنید." };
		}
		if (tariffCodes.some((value) => !isValidTariffCode(value))) {
			return { error: TARIFF_CODE_INVALID_MESSAGE };
		}
		return { goods, tariffCodes };
	}

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (saving || (serviceId && !services.length)) return;
		setError("");
		setDuplicateContract(null);
		if (
			!serviceMode &&
			step === 0 &&
			(!buyer || !customer || !inspection.referenceNo.trim())
		) {
			setError("خریدار، مشتری و شماره مرجع را وارد کنید.");
			return;
		}
		if (step < steps.length - 1) {
			setStep(1);
			return;
		}

		const pendingLists = !serviceMode ? commitPendingLists(inspection) : null;
		if (pendingLists && "error" in pendingLists) {
			setError(pendingLists.error);
			return;
		}

		setSaving(true);
		try {
			if (pendingLists) {
				const coverage = await validateTariffCoverage(pendingLists.tariffCodes);
				if (coverage !== true) {
					setError(coverage);
					return;
				}
			}
			let result: ContractNumber;
			if (serviceMode && contract?.inspection) {
				const updatedServices = services.map((service) => ({
					...service,
					amount: normalizeNumber(service.amount),
					loadingDays: Number(normalizeNumber(service.loadingDays)),
					psiDays: Number(normalizeNumber(service.psiDays)),
				}));
				result = await updateContractNumber(
					contract.id,
					serviceId
						? { inspectionService: updatedServices[0] }
						: { inspectionServices: updatedServices, inspectionScope: scope },
				);
			} else if (buyer && customer) {
				const {
					services: savedServices,
					scope: savedScope,
					riskLevel: _riskLevel,
					...details
				} = inspection;
				const referenceNo = details.referenceNo.trim();
				if (!contract) {
					const existing = await findDuplicateByReference(referenceNo);
					if (existing) {
						setDuplicateContract(existing);
						setStep(0);
						setError(
							"شماره مرجع تکراری است. قرارداد موجود را انتخاب کنید و از همان ادامه دهید.",
						);
						return;
					}
				}
				const resolvedProforma =
					proforma.trim() ||
					(details.referenceType === "proforma" ? referenceNo : "");
				const committed =
					pendingLists && !("error" in pendingLists)
						? pendingLists
						: { goods: details.goods, tariffCodes: details.tariffCodes };
				const data = {
					title: composeContractTitle(buyer, customer, referenceNo),
					buyerId: buyer.id,
					customerId: customer.id,
					proforma: resolvedProforma,
					inspection: {
						...details,
						referenceNo,
						goods: committed.goods,
						tariffCodes: committed.tariffCodes,
						proformaAmount: normalizeNumber(details.proformaAmount),
					},
				};
				result = contract
					? await updateContractNumber(contract.id, data)
					: await createContractNumber(data);
			} else {
				setStep(0);
				setError("خریدار و مشتری را انتخاب کنید.");
				return;
			}
			onClose(!serviceMode && buyer && customer
				? { ...result, buyerId: buyer, customerId: customer }
				: result);
		} catch (failure) {
			setError(
				(failure as { message?: string }).message ||
					"ثبت اطلاعات قرارداد انجام نشد.",
			);
		} finally {
			setSaving(false);
		}
	}

	let fields: ReactNode;
	if (serviceMode) {
		fields = (
			<ContractServicesFields
				step={step}
				singleService={Boolean(serviceId)}
				services={services}
				onServicesChange={setServices}
				scope={scope}
				onScopeChange={setScope}
			/>
		);
	} else {
		fields = (
			<div className="grid items-start gap-4 sm:grid-cols-2">
				<div className="grid gap-2 text-sm sm:col-span-2">
					<span>عنوان قرارداد</span>
					<div
						className="rounded-md border bg-muted/40 px-3 py-2 text-sm"
						data-testid="composed-contract-title"
					>
						{composedTitle || (
							<span className="text-muted-foreground">
								از ترکیب خریدار، مشتری و شماره مرجع ساخته می‌شود
							</span>
						)}
					</div>
				</div>
				<SelectField
					label="نوع بازرسی"
					options={contractTypes}
					value={inspection.type}
					onChange={(value) => setField("type", value)}
					required
				/>
				<div role="group" aria-label="خریدار" className="grid gap-2 text-sm">
					<span>
						خریدار <span className="text-destructive">*</span>
					</span>
					<BuyerSelect
						value={buyer}
						onChange={setBuyer}
						disabled={saving}
						portalContainer={dialogContainer}
					/>
				</div>
				<div role="group" aria-label="مشتری" className="grid gap-2 text-sm">
					<span>
						مشتری <span className="text-destructive">*</span>
					</span>
					<UserLookupApiSelect
						portalContainer={dialogContainer}
						value={customer}
						onChange={(value) => setCustomer(value ?? undefined)}
						disabled={saving}
						mode="branchCustomerOrPersonnel"
					/>
				</div>
				<TextField
					label="شماره مرجع"
					value={inspection.referenceNo}
					onChange={(value) => setField("referenceNo", value)}
					required
				/>
				<SelectField
					label="نوع شماره مرجع"
					options={referenceTypes}
					value={inspection.referenceType}
					onChange={(value) => setField("referenceType", value)}
					required
				/>
				<TextField
					label="واردکننده"
					value={inspection.importerName ?? ""}
					onChange={(value) => setField("importerName", value)}
				/>
				<label className="grid gap-2 text-sm">
					<span>
						مبلغ پروفرما <span className="text-destructive">*</span>
					</span>
					<MaskInput
						dir="ltr"
						inputMode="decimal"
						mask={Number}
						thousandsSeparator=","
						radix="."
						mapToRadix={["٫"]}
						scale={6}
						min={0}
						prepare={(value: string) => normalizeNumber(value).replace(/[,٬]/g, "")}
						unmask
						value={inspection.proformaAmount}
						onAccept={(value) => setField("proformaAmount", String(value))}
						required
					/>
				</label>
				<SelectField
					label="نوع ارز"
					options={currencyOptions}
					value={inspection.proformaCurrency}
					onChange={(value) => setField("proformaCurrency", value)}
					required
				/>
				<div className="min-w-0 sm:col-span-2">
					<ListField
						key="goods"
						label="نام کالا"
						items={inspection.goods}
						onChange={(value) => setField("goods", value)}
						pending={pendingGoodsItem}
						onPendingChange={setPendingGoodsItem}
					/>
				</div>
				<div className="min-w-0 sm:col-span-2">
					<TariffCodeField
						key="tariffs"
						required
						compact
						codes={inspection.tariffCodes}
						pending={pendingTariffCode}
						onPendingChange={setPendingTariffCode}
						onChange={(value) => setField("tariffCodes", value)}
					/>
				</div>
			</div>
		);
	}

	return (
		<Dialog
			open={open}
			onOpenChange={(next) => {
				if (!next && !saving) onClose(undefined);
			}}
		>
			<DialogContent
				ref={setDialogContainer}
				dir="rtl"
				className="flex max-h-[calc(100dvh-3rem)] w-[calc(100%-2rem)] max-w-3xl flex-col overflow-hidden"
				aria-describedby={undefined}
			>
				<DialogHeader>
					<DialogTitle>
						{serviceMode
							? "خدمات قرارداد بازرسی"
							: contract
								? "ویرایش قرارداد بازرسی"
								: "ایجاد قرارداد بازرسی جدید"}
					</DialogTitle>
				</DialogHeader>
				{steps.length > 1 && (
					<ol className="grid grid-cols-2 gap-2 text-sm">
						{steps.map((label, index) => (
							<li
								key={label}
								aria-current={step === index ? "step" : undefined}
								className={
									step === index
										? "rounded-md border border-primary bg-muted p-2 font-medium"
										: "rounded-md border p-2 text-muted-foreground"
								}
							>
								{label}
							</li>
						))}
					</ol>
				)}
				<form className="flex min-h-0 flex-1 flex-col gap-4" onSubmit={submit}>
					<div className="min-h-0 min-w-0 overflow-x-hidden overflow-y-auto overscroll-contain p-1">
						<fieldset className="min-w-0" disabled={saving}>
							{fields}
						</fieldset>
					</div>
					{error && (
						<p role="alert" className="text-sm text-destructive">
							{error}
						</p>
					)}
					{duplicateContract && (
						<div
							role="status"
							className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-3 text-sm"
						>
							<div className="font-medium">قرارداد موجود با این شماره مرجع</div>
							<div className="text-muted-foreground">
								{duplicateContract.title || "بدون عنوان"} ·{" "}
								<span dir="ltr">{duplicateContract.cn}</span>
							</div>
							<div className="flex flex-wrap gap-2">
								<DynamicLink
									href={getDynamicUrl(
										`/dashboard/inspection/contract/${duplicateContract.id}`,
									)}
									passHref
								>
									<Button type="button" size="sm" variant="outline">
										مشاهده قرارداد
									</Button>
								</DynamicLink>
								<Button
									type="button"
									size="sm"
									variant="primary"
									onClick={() => onClose(duplicateContract)}
								>
									انتخاب همین قرارداد
								</Button>
							</div>
						</div>
					)}
					<div className="flex shrink-0 justify-end gap-2 border-t pt-3">
						{step > 0 && (
							<Button
								type="button"
								variant="outline"
								disabled={saving}
								onClick={() => {
									setStep(0);
									setError("");
								}}
							>
								مرحله قبل
							</Button>
						)}
						<Button type="submit" variant="primary" disabled={saving}>
							{saving
								? "در حال ثبت…"
								: step < steps.length - 1
									? "مرحله بعد"
									: serviceMode
										? "ثبت خدمات"
										: "ثبت قرارداد"}
						</Button>
					</div>
				</form>
			</DialogContent>
		</Dialog>
	);
}
