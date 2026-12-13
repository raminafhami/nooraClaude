"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { TariffCodeField } from "@/inspection/dispatcher-category/components/TariffCodeField";
import { BuyerApi } from "@/buyers/models/BuyerApi";
import { Button } from "@/components/ui/button";
import { DateInput } from "@/components/ui/date-input";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { DialogProps } from "@/components/ui/dialog/use-dialogs";
import { Input } from "@/components/ui/input";
import { customs } from "@/data/customs";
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
	decimal,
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
				<span>{label}</span>
				<Input
					className="mt-2"
					name="pendingListItem"
					value={pending}
					onChange={(event) => onPendingChange(event.target.value)}
					onKeyDown={(event) => {
						if (event.key === "Enter") {
							event.preventDefault();
							add();
						}
					}}
				/>
			</label>
			<Button
				type="button"
				variant="outline"
				size="sm"
				disabled={!valid}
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
	section?: "services";
	serviceId?: string;
};

export function InspectionContractDialog({
	open,
	onClose,
	payload,
}: DialogProps<Payload | undefined, ContractNumber | undefined>) {
	const contract = payload?.contract;
	const serviceMode = payload?.section === "services";
	const serviceId = serviceMode ? payload?.serviceId : undefined;
	const [step, setStep] = useState(0);
	const [dialogContainer, setDialogContainer] = useState<HTMLDivElement | null>(
		null,
	);
	const [buyer, setBuyer] = useState<BuyerApi | null>(
		asNavigationProp(contract?.buyerId) ?? null,
	);
	const [customer, setCustomer] = useState<UserLookupApi | undefined>(
		asNavigationProp(contract?.customerId),
	);
	const [proforma, setProforma] = useState(contract?.proforma ?? "");
	const [inspection, setInspection] = useState({
		...emptyInspection,
		...contract?.inspection,
		referenceType:
			contract?.inspection?.referenceType === "other"
				? ""
				: (contract?.inspection?.referenceType ?? ""),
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
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState("");
	const [duplicateContract, setDuplicateContract] =
		useState<ContractNumber | null>(null);
	const formRef = useRef<HTMLFormElement>(null);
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

	function hasUnaddedPendingListItem(form: HTMLFormElement | null) {
		if (form instanceof HTMLFormElement) {
			return new FormData(form)
				.getAll("pendingListItem")
				.some((item) => String(item).trim());
		}
		// After await, React may clear event.currentTarget; fall back to lifted state.
		return Boolean(pendingGoodsItem.trim());
	}

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		// Capture before any await — React nulls synthetic event.currentTarget after yield.
		const formEl =
			event.currentTarget instanceof HTMLFormElement
				? event.currentTarget
				: formRef.current instanceof HTMLFormElement
					? formRef.current
					: null;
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
		if (!serviceMode && step === 0) {
			try {
				const existing = await findDuplicateByReference(
					inspection.referenceNo.trim(),
				);
				if (existing) {
					setDuplicateContract(existing);
					setError(
						"شماره مرجع تکراری است. قرارداد موجود را انتخاب کنید و از همان ادامه دهید.",
					);
					return;
				}
			} catch (failure) {
				console.error(failure);
			}
		}
		if (step < steps.length - 1) {
			setStep(1);
			return;
		}

		if (!serviceMode && hasUnaddedPendingListItem(formEl)) {
			setError(
				"برای ثبت مقدار واردشده در فهرست کالا، ابتدا «افزودن مورد» را بزنید.",
			);
			return;
		}

		setSaving(true);
		try {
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
				const data = {
					title: composeContractTitle(buyer, customer, referenceNo),
					buyerId: buyer.id,
					customerId: customer.id,
					proforma: resolvedProforma,
					inspection: {
						...details,
						referenceNo,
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
			onClose(result);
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
				<TextField
					label="شماره کوتاژ"
					value={inspection.customsDeclarationNo}
					onChange={(value) => setField("customsDeclarationNo", value)}
				/>
				<TextField
					label="شماره ثبت سفارش"
					value={inspection.registrationOrderNo}
					onChange={(value) => setField("registrationOrderNo", value)}
				/>
				<TextField
					label="شماره پروفرما"
					value={proforma}
					onChange={setProforma}
				/>
				<div className="grid gap-2 text-sm">
					<span>تاریخ پروفرما</span>
					<DateInput
						format="YYYY/MM/DD"
						value={inspection.proformaDate}
						disabled={saving}
						onChange={(value) =>
							setField("proformaDate", typeof value === "string" ? value : "")
						}
					/>
				</div>
				<SelectField
					label="گمرک نهایی مقصد"
					options={customs}
					value={inspection.destinationCustoms}
					onChange={(value) => setField("destinationCustoms", value)}
				/>
				<TextField
					label="شهر محل بازرسی"
					value={inspection.inspectionCity}
					onChange={(value) => setField("inspectionCity", value)}
				/>
				<TextField
					label="مبلغ پروفرما"
					value={inspection.proformaAmount}
					onChange={(value) => setField("proformaAmount", value)}
					inputMode="decimal"
					pattern={decimal}
					required
				/>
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
						codes={inspection.tariffCodes}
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
				className="flex max-h-[calc(100dvh-3rem)] w-[calc(100%-2rem)] max-w-3xl flex-col"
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
				<form
					ref={formRef}
					className="flex min-h-0 flex-1 flex-col gap-4"
					onSubmit={submit}
				>
					<fieldset
						className="min-h-0 min-w-0 overflow-y-auto overscroll-contain p-1"
						disabled={saving}
					>
						{fields}
					</fieldset>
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
