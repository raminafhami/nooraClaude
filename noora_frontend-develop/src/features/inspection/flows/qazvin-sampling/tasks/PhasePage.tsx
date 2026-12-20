"use client";

import { useEffect, useRef, useState } from "react";
import {
	Controller,
	useFieldArray,
	useFormContext,
	useWatch,
} from "react-hook-form";
import { TariffCodeField } from "@/inspection/dispatcher-category/components/TariffCodeField";

import apiClient from "@/api/client";
import getSamplingInventory from "@/api/products/getSamplingInventory";
import { useLoggedInUser } from "@/auth/hooks/useLoggedInUser";
import { Buyer } from "@/buyers/models/Buyer";
import { getBuyerById } from "@/buyers/services/getBuyerById";
import { getBuyers } from "@/buyers/services/getBuyers";
import { matchesBuyerName } from "@/buyers/utils/searchBuyerName";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { addWatcherToInstance } from "@/felo/instances/services/addWatcherToInstance";
import { useTaskContext } from "@/felo/tasks/hooks/useTaskContext";
import { Task } from "@/felo/tasks/models/Task";
import { DateInput } from "@/form/DateInput";
import { Input } from "@/form/Input";
import { Select, SelectDynamic } from "@/form/select";
import { Textarea } from "@/form/textarea";
import { getInspectors } from "@/inspection/services/getInspectors";
import { CaseType } from "@/inspection/models/CaseType";
import { User } from "@/identity/users/models/User";
import { SamplingCaseType } from "../../SamplingCaseType";
import { PriceInput } from "@/ui/MaskInput/PriceInput";
import { Head } from "@/ui/Head";

import {
	customsLocations,
	markingStatuses,
	mismatchStatuses,
	photoStatuses,
	QazvinIds,
	samplingPlaces,
	sealTypes,
	shipmentTypes,
} from "../data/Ids";
import { FORM_PRODUCT_NAME } from "../data/warehouseProducts";
import { schema } from "./PhaseSchema";

const sealProductKeys = { label: "label-seal", strap: "strap-seal" } as const;

const setOptions = {
	shouldDirty: true,
	shouldTouch: true,
	shouldValidate: true,
} as const;

type SealEntry = { sealType: string; sealProductId: string; seal: string };

function sealTypeLabel(value: string) {
	return sealTypes.find((item) => item.value === value)?.label || value;
}

function readGoodsSeals(row?: Record<string, any>): SealEntry[] {
	const entries =
		Array.isArray(row?.seals) && row.seals.length
			? row.seals
			: row
				? [row]
				: [];
	return entries.flatMap((entry: Partial<SealEntry>) => {
		const seal = String(entry?.seal ?? "").trim();
		return seal
			? [
					{
						sealType: entry.sealType || row?.sealType || "",
						sealProductId: entry.sealProductId || "",
						seal,
					},
				]
			: [];
	});
}

function emptyGoodsRow(seed?: Record<string, any>) {
	return {
		description: seed?.description || "",
		specs: seed?.specs || "",
		weight: seed?.weight || "",
		sample: seed?.sample || "",
		marking: seed?.marking || "",
		packageCount: seed?.packageCount || "",
		packageType: seed?.packageType || "",
	};
}

type SealChoice = {
	value: string;
	label: string;
	productId: string;
	code: string;
};

const requiredFields: Record<string, string> = {
	BuyerId: "خریدار",
	BuyerAddress: "آدرس خریدار",
	BuyerNationalId: "شناسه ملی",
	BuyerEconomicCode: "کد اقتصادی",
	ShipmentType: "نوع محموله",
	FormCode: "کد فرم",
	FormNo: "شماره فرم",
	FormDate: "تاریخ فرم",
	CoordinatorName: "هماهنگ کننده",
	SamplingTime: "ساعت",
	SamplingCustoms: "گمرک",
	SamplingPlace: "محل",
	SamplingPlaceDetail: "شرح محل",
	DeclarationNo: "شماره اظهارنامه",
	DeclarationDate: "تاریخ اظهارنامه",
	ServicePrice: "مبلغ خالص",
	CaseType: "نوع درخواست",
	SamplerId: "نمونه‌بردار",
	InspectorPersonnelNo: "شماره پرسنلی",
	PhotoStatus: "عکس برداری",
	NonConformityStatus: "عدم انطباق",
	FinalResult: "نتیجه نهایی",
};
function Star({ name = "" }: { name?: string }) {
	if (
		[
			"CustomsLetterNo",
			"CustomsLetterDate",
			"WarehouseReceiptNo",
			"WarehouseReceiptDate",
		].includes(name)
	)
		return null;
	return <span className="text-red-600"> *</span>;
}
function TextInput({
	label,
	name,
	dir,
	type,
	readOnly,
	className,
}: {
	label: string;
	name: string;
	dir?: "ltr" | "rtl";
	type?: string;
	readOnly?: boolean;
	className?: string;
}) {
	const { register } = useFormContext();

	return (
		<div
			className={
				className ?? "col-span-full space-y-2 sm:col-span-6 lg:col-span-3"
			}
		>
			<label htmlFor={name}>
				{label}
				<Star name={name} />
			</label>
			<Input
				dir={dir}
				id={name}
				readOnly={readOnly}
				type={type}
				{...register(name)}
			/>
		</div>
	);
}

function DateField({
	label,
	name,
	className,
}: {
	label: string;
	name: string;
	className?: string;
}) {
	const { control, setValue } = useFormContext();

	return (
		<Controller
			control={control}
			name={name}
			render={({ field }) => (
				<div
					className={
						className ?? "col-span-full space-y-2 sm:col-span-6 lg:col-span-3"
					}
				>
					<label htmlFor={field.name}>
						{label}
						<Star name={name} />
					</label>
					<DateInput
						autoComplete="off"
						id={field.name}
						value={field.value}
						onMutate={(v) => setValue(field.name, v || "", setOptions)}
					/>
				</div>
			)}
		/>
	);
}

function ChoiceField({
	label,
	name,
	items,
	className,
}: {
	label: string;
	name: string;
	items: { value: string; label: string }[];
	className?: string;
}) {
	const { control, setValue } = useFormContext();

	return (
		<Controller
			control={control}
			name={name}
			render={({ field }) => (
				<div
					className={
						className ?? "col-span-full space-y-2 sm:col-span-6 lg:col-span-3"
					}
				>
					<label htmlFor={field.name}>
						{label}
						<Star name={name} />
					</label>
					<Select
						id={field.name}
						items={items}
						value={field.value}
						onMutate={(v) => {
							const next = v || "";
							setValue(field.name, next, setOptions);
						}}
					/>
				</div>
			)}
		/>
	);
}

function NoteField({ label, name }: { label: string; name: string }) {
	const { control } = useFormContext();

	return (
		<Controller
			control={control}
			name={name}
			render={({ field }) => (
				<div className="col-span-full space-y-2">
					<label htmlFor={field.name}>
						{label}
						<Star name={name} />
					</label>
					<Textarea
						className="min-h-[6rem]"
						id={field.name}
						name={field.name}
						ref={field.ref}
						value={field.value ?? ""}
						onBlur={field.onBlur}
						onChange={field.onChange}
					/>
				</div>
			)}
		/>
	);
}

function PhasePage() {
	const { identity } = useLoggedInUser();
	const { hooks } = useTaskContext();
	const { control, getValues, register, setValue } = useFormContext();
	const {
		fields: goodsFields,
		append: appendGoods,
		remove: removeGoods,
		replace: replaceGoods,
	} = useFieldArray({ control, name: QazvinIds.goodsRows });
	const goodsSeeded = useRef(false);

	const [buyers, setBuyers] = useState<Buyer[]>([]);
	const [samplers, setSamplers] = useState<User[]>([]);
	const [formCodes, setFormCodes] = useState<
		{ value: string; label: string }[]
	>([]);
	const [formCodeNote, setFormCodeNote] = useState("");
	const [sealsByType, setSealsByType] = useState<Record<string, SealChoice[]>>(
		{},
	);
	const [sealNote, setSealNote] = useState("");

	const samplerId = useWatch({ control, name: QazvinIds.samplerId });
	const buyerId = useWatch({ control, name: QazvinIds.buyerId });
	const watchedSeals = useWatch({ control, name: QazvinIds.seals });
	const sealEntries: SealEntry[] = Array.isArray(watchedSeals)
		? watchedSeals
		: [];
	const samplingPlace = useWatch({ control, name: QazvinIds.samplingPlace });
	const formCode = useWatch({ control, name: QazvinIds.formCode });
	const photoStatus = useWatch({ control, name: QazvinIds.photoStatus });
	const mismatch = useWatch({ control, name: QazvinIds.nonConformityStatus });
	const placeLabel =
		samplingPlaces.find((item) => item.value === samplingPlace)?.label ||
		"شرح محل";

	useEffect(() => {
		if (goodsSeeded.current) return;
		goodsSeeded.current = true;
		const current = getValues(QazvinIds.goodsRows);
		if (!Array.isArray(getValues(QazvinIds.seals))) {
			const previous: SealEntry[] = Array.isArray(current)
				? current.flatMap(readGoodsSeals)
				: [];
			if (!previous.length && getValues(QazvinIds.sealNumber)) {
				previous.push({
					seal: getValues(QazvinIds.sealNumber),
					sealType: getValues(QazvinIds.sealType),
					sealProductId: getValues(QazvinIds.sealProductId),
				});
			}
			setValue(
				QazvinIds.seals,
				Array.from(
					new Map(previous.map((x) => [x.sealType + ":" + x.seal, x])).values(),
				),
			);
		}
		if (Array.isArray(current) && current.length) {
			replaceGoods(current.map(emptyGoodsRow));
			return;
		}
		replaceGoods([
			emptyGoodsRow({
				description: getValues(QazvinIds.goodsDescription),
				specs: getValues(QazvinIds.physicalSpecs),
				weight: getValues(QazvinIds.grossWeight),
				sample: getValues(QazvinIds.sampleQuantity),
				marking: getValues(QazvinIds.marking) || "",
				packageCount: getValues(QazvinIds.packageCount) || "",
				packageType: getValues(QazvinIds.packageType) || "",
			}),
		]);
	}, [getValues, replaceGoods, setValue]);

	const selectedSeals = new Set(
		sealEntries.map((entry) => entry.sealType + ":" + entry.seal),
	);
	function setSeals(entries: SealEntry[]) {
		setValue(QazvinIds.seals, entries, setOptions);
	}

	useEffect(() => {
		let cancelled = false;

		(async () => {
			try {
				const [buyerList, samplerList] = await Promise.all([
					getBuyers(),
					getInspectors(identity.branchId).catch(() => [] as User[]),
				]);
				if (cancelled) return;
				setBuyers(buyerList);
				setSamplers(samplerList);

				if (identity.branchId && !getValues(QazvinIds.branchId)) {
					setValue(QazvinIds.branchId, identity.branchId, setOptions);
				}
				if (!getValues(QazvinIds.caseType)) {
					setValue(QazvinIds.caseType, CaseType.Official, setOptions);
				}
				// Surveyor filling their own start: preselect self so warehouse
				// codes issued to their userId load without an extra click.
				const currentSamplerId = getValues(QazvinIds.samplerId);
				if (
					!currentSamplerId &&
					identity.id &&
					samplerList.some((user) => user.id === identity.id)
				) {
					const self = samplerList.find((user) => user.id === identity.id);
					setValue(QazvinIds.samplerId, identity.id, setOptions);
					setValue(QazvinIds.samplerName, self?.fullname || "", setOptions);
				}
			} catch (err) {
				console.error(err);
			}
		})();

		return () => {
			cancelled = true;
		};
	}, [identity.branchId, identity.id, getValues, setValue]);

	useEffect(() => {
		let cancelled = false;
		setFormCodes([]);
		setSealsByType({});
		setFormCodeNote(samplerId ? "" : "ابتدا نمونه‌بردار را انتخاب کنید.");
		setSealNote(samplerId ? "" : "ابتدا نمونه‌بردار را انتخاب کنید.");
		if (!samplerId) return;
		getSamplingInventory(samplerId)
			.then((items) => {
				if (cancelled) return;
				const forms =
					items.find((item) => item.key === "sampling-form")?.unUsedCodes ?? [];
				setFormCodes(
					forms.map((serial) => ({
						value: String(serial),
						label: String(serial),
					})),
				);
				setFormCodeNote(
					forms.length
						? ""
						: "کد فرم استفاده‌نشده‌ای برای این نمونه‌بردار موجود نیست.",
				);
				const seals = Object.fromEntries(
					Object.entries(sealProductKeys).map(([type, key]) => {
						const product = items.find((item) => item.key === key);
						return [
							type,
							product?.unUsedCodes.map((serial) => ({
								value: `${product.productId}:${serial}`,
								label: `${product.productName} — ${serial}`,
								productId: product.productId,
								code: String(serial),
							})) ?? [],
						];
					}),
				);
				setSealsByType(seals);
				setSealNote(
					Object.values(seals).some((items) => items.length)
						? ""
						: "پلمپ استفاده‌نشده‌ای برای این نمونه‌بردار موجود نیست.",
				);
			})
			.catch((error) => {
				if (cancelled) return;
				const message =
					error instanceof Error
						? error.message
						: "فهرست کدهای انبار دریافت نشد.";
				setFormCodeNote(message);
				setSealNote(message);
			});
		return () => {
			cancelled = true;
		};
	}, [samplerId]);

	useEffect(() => {
		if (hooks.get().length === 0) {
			hooks.registerHook(
				"pre-submit",
				async ({ task, data }: { task: Task; data: Record<string, any> }) => {
					const goodsRows: ReturnType<typeof emptyGoodsRow>[] = Array.isArray(
						data[QazvinIds.goodsRows],
					)
						? data[QazvinIds.goodsRows]
						: [];
					for (const key of Object.keys(schema.shape)) {
						if (
							key === QazvinIds.goodsRows ||
							key === QazvinIds.customsTariffNos
						)
							continue;
						if (data[key] === undefined || data[key] === null) {
							data[key] = "";
						}
					}

					const rows = goodsRows.map(emptyGoodsRow);
					const entries: SealEntry[] = data[QazvinIds.seals] ?? [];
					const missing: string[] = [];
					for (const [key, label] of Object.entries(requiredFields)) {
						if (!String(data[key] ?? "").trim()) missing.push(label);
					}
					if (!data.CustomsTariffNos?.length) missing.push("کد تعرفه");
					if (!entries.length) missing.push("حداقل یک پلمپ");
					if (!rows.length) missing.push("ردیف کالا");
					rows.forEach((row, index) => {
						if (Object.values(row).some((x) => !String(x ?? "").trim()))
							missing.push("اطلاعات ردیف " + (index + 1));
					});
					if (data.PhotoStatus === "done" && !String(data.MinPhotos).trim())
						missing.push("حداقل تعداد عکس");
					if (data.PhotoStatus === "notDone" && !data.NoPhotoReason.trim())
						missing.push("علت عدم عکس برداری");
					if (
						data.NonConformityStatus === "yes" &&
						!data.NonConformityDescription.trim()
					)
						missing.push("شرح عدم انطباق");
					if (missing.length)
						throw new Error(
							"تکمیل این موارد الزامی است: " + missing.join("، "),
						);
					if (
						!/^\d+$/.test(data.ServicePrice) ||
						!Number.isSafeInteger(+data.ServicePrice) ||
						+data.ServicePrice <= 0
					)
						throw new Error("مبلغ خالص را به ریال و بیشتر از صفر وارد کنید.");
					data.SealNumber = entries[0].seal;
					data.SealType = entries[0].sealType;
					data.SealProductId = entries[0].sealProductId;
					data[QazvinIds.goodsRows] = rows;
					const first = rows[0];
					if (first) {
						data[QazvinIds.goodsDescription] = first.description || "";
						data[QazvinIds.physicalSpecs] = first.specs || "";
						data[QazvinIds.grossWeight] = first.weight || "";
						data[QazvinIds.marking] = first.marking || "";
						data[QazvinIds.packageCount] = first.packageCount || "";
						data[QazvinIds.packageType] = first.packageType || "";
					}
					const quantity = rows.reduce(
						(sum, row) => sum + (Number(row.sample) || 0),
						0,
					);
					if (quantity) {
						data[QazvinIds.sampleQuantity] = String(quantity);
					}

					if (!data[QazvinIds.branchId] && identity.branchId) {
						data[QazvinIds.branchId] = identity.branchId;
					}
					data["BranchId"] =
						data[QazvinIds.branchId] || identity.branchId || "";
					if (data[QazvinIds.buyerId]) {
						const buyer = await getBuyerById(data[QazvinIds.buyerId]);
						if (!buyer) {
							throw new Error("خریدار این پرونده پیدا نشد.");
						}
						data["Buyer"] = buyer;
					}

					if (data[QazvinIds.samplerId]) {
						await addWatcherToInstance(
							task.instanceId,
							data[QazvinIds.samplerId],
						);
					}
				},
			);
		}
	}, [hooks]);

	async function applyBuyer(buyer?: Buyer | null) {
		const id = buyer?.id || "";
		setValue(QazvinIds.buyerId, id, setOptions);
		setValue(QazvinIds.buyerName, buyer?.name || "", setOptions);
		setValue(QazvinIds.buyerAddress, buyer?.address || "", setOptions);
		setValue(QazvinIds.buyerNationalId, buyer?.nationalCode || "", setOptions);
		setValue(
			QazvinIds.buyerEconomicCode,
			buyer?.economicCode || "",
			setOptions,
		);
	}

	function applySampler(id: string) {
		if (id !== getValues(QazvinIds.samplerId)) {
			setFormCodes([]);
			setSealsByType({});
			setValue(QazvinIds.formCode, "", setOptions);
			setSeals([]);
			setValue(QazvinIds.inspectorPersonnelNo, "", setOptions);
		}
		const sampler = samplers.find((item) => item.id === id);
		setValue(QazvinIds.samplerId, id, setOptions);
		setValue(QazvinIds.samplerName, sampler?.fullname || "", setOptions);
	}
	const buyerRecord = buyers.find((b) => b.id === buyerId);
	const [personnelCode, setPersonnelCode] = useState("");
	useEffect(() => {
		let cancelled = false;
		setPersonnelCode("");
		if (!samplerId) return;
		apiClient
			.get<{ personnelCode?: string }>({ url: `/personnel/${samplerId}` })
			.then((response) => {
				if (cancelled) return;
				const code = response.result?.personnelCode?.trim();
				if (code) {
					setPersonnelCode(code);
					setValue(QazvinIds.inspectorPersonnelNo, code, setOptions);
				}
			})
			.catch(() => {
				if (!cancelled) setPersonnelCode("");
			});
		return () => {
			cancelled = true;
		};
	}, [samplerId, setValue]);

	return (
		<div className="grid grid-cols-1 gap-y-6 sm:grid-cols-12 sm:gap-x-10">
			<div className="col-span-full">
				<Head.Root>
					<Head.Title text="گزارش بازرسی و نمونه برداری تعیین ماهیت کالا" />
				</Head.Root>
			</div>

			<Alert className="col-span-full">
				<AlertDescription>
					پس از انتخاب نمونه‌بردار، کدهای «{FORM_PRODUCT_NAME}»، «پلمپ برچسبی» و
					«پلمپ تسمه ای» فقط از خروج انبار به همان پرسنل (userId) خوانده
					می‌شوند.
				</AlertDescription>
			</Alert>

			<div className="col-span-full space-y-2 sm:col-span-6">
				<label htmlFor={QazvinIds.buyerId}>
					خریدار/صاحب کالا
					<Star />
				</label>
				<SelectDynamic<Buyer>
					id={QazvinIds.buyerId}
					value={buyers.find((buyer) => buyer.id === buyerId)}
					onCompare={(a, b) => a?.id === b?.id}
					onLabel={(buyer) => buyer.name || buyer.nameEn || ""}
					onMutate={(buyer) => applyBuyer(buyer)}
					onSearch={(term) => {
						const q = term.trim().toLowerCase();
						if (!q) return buyers;
						return buyers.filter(
							(buyer) =>
								!buyer.isDeleted &&
								(matchesBuyerName(q, buyer.name, buyer.nameEn) ||
									buyer.nationalCode?.includes(q) ||
									buyer.economicCode?.includes(q)),
						);
					}}
				/>
			</div>
			<input type="hidden" {...register(QazvinIds.buyerId)} />
			<input type="hidden" {...register(QazvinIds.buyerName)} />
			<TextInput
				label="آدرس"
				name={QazvinIds.buyerAddress}
				readOnly={!buyerId || !!buyerRecord?.address?.trim()}
			/>
			<TextInput
				label="شناسه ملی"
				name={QazvinIds.buyerNationalId}
				dir="ltr"
				readOnly={!buyerId || !!buyerRecord?.nationalCode?.trim()}
			/>
			<TextInput
				label="کد اقتصادی"
				name={QazvinIds.buyerEconomicCode}
				dir="ltr"
				readOnly={!buyerId || !!buyerRecord?.economicCode?.trim()}
			/>

			<ChoiceField
				items={shipmentTypes}
				label="نوع محموله"
				name={QazvinIds.shipmentType}
			/>
			<div className="col-span-full grid grid-cols-1 gap-y-4 sm:grid-cols-3 sm:gap-x-6">
				<ChoiceField
					className="space-y-2"
					items={
						formCode && !formCodes.some((item) => item.value === formCode)
							? [{ value: formCode, label: formCode }, ...formCodes]
							: formCodes
					}
					label="کد فرم"
					name={QazvinIds.formCode}
				/>
				<TextInput
					className="space-y-2"
					label="شماره فرم"
					name={QazvinIds.formNo}
				/>
				<DateField
					className="space-y-2"
					label="تاریخ فرم"
					name={QazvinIds.formDate}
				/>
			</div>
			{formCodeNote ? (
				<p className="col-span-full -mt-2 text-sm text-muted-foreground">
					{formCodeNote}
				</p>
			) : null}
			<TextInput
				label="هماهنگ کننده/نماینده صاحب کالا"
				name={QazvinIds.coordinatorName}
			/>
			<TextInput label="شماره نامه گمرک" name={QazvinIds.customsLetterNo} />
			<DateField label="تاریخ نامه گمرک" name={QazvinIds.customsLetterDate} />
			<TextInput
				dir="ltr"
				label="ساعت نمونه برداری"
				name={QazvinIds.samplingTime}
				type="time"
			/>
			<ChoiceField
				items={customsLocations}
				label="گمرک محل نمونه برداری"
				name={QazvinIds.samplingCustoms}
			/>
			<div className="col-span-full grid grid-cols-2 gap-x-10">
				<ChoiceField
					className="space-y-2"
					items={samplingPlaces}
					label="محل نمونه برداری"
					name={QazvinIds.samplingPlace}
				/>
				<TextInput
					className="space-y-2"
					label={placeLabel}
					name={QazvinIds.samplingPlaceDetail}
				/>
			</div>
			<TextInput label="شماره اظهارنامه" name={QazvinIds.declarationNo} />
			<div className="col-span-full">
				<Controller
					control={control}
					name={QazvinIds.customsTariffNos}
					defaultValue={[]}
					render={({ field }) => (
						<TariffCodeField
							required
							codes={field.value ?? []}
							onChange={field.onChange}
						/>
					)}
				/>
			</div>
			<DateField label="تاریخ اظهارنامه" name={QazvinIds.declarationDate} />
			<TextInput label="شماره قبض انبار" name={QazvinIds.warehouseReceiptNo} />
			<DateField
				label="تاریخ قبض انبار"
				name={QazvinIds.warehouseReceiptDate}
			/>
			<Controller
				control={control}
				name={QazvinIds.servicePrice}
				render={({ field }) => (
					<div className="col-span-full space-y-2 sm:col-span-6 lg:col-span-3">
						<label htmlFor={field.name}>
							مبلغ خالص نمونه‌برداری (ریال)
							<Star />
						</label>
						<PriceInput
							name={field.name}
							dir="ltr"
							value={field.value ?? ""}
							maskOptions={{ scale: 0, thousandsSeparator: "," }}
							onChange={field.onChange}
						/>
					</div>
				)}
			/>
			<SamplingCaseType />

			<Controller
				control={control}
				name={QazvinIds.samplerId}
				render={({ field }) => (
					<div className="col-span-full space-y-2 sm:col-span-6 lg:col-span-3">
						<label htmlFor={field.name}>
							نام بازرس/نمونه‌بردار
							<Star />
						</label>
						<Select
							id={field.name}
							items={samplers.map((user) => ({
								value: user.id,
								label: user.fullname,
							}))}
							value={field.value}
							onMutate={(v) => applySampler(v || "")}
						/>
					</div>
				)}
			/>
			<input type="hidden" {...register(QazvinIds.samplerName)} />
			<TextInput
				label="شماره پرسنلی بازرس/نمونه‌بردار"
				name={QazvinIds.inspectorPersonnelNo}
				readOnly={!samplerId || !!personnelCode}
			/>

			<div className="col-span-full space-y-2">
				<h3 className="text-sm font-semibold">
					پلمپ‌های نمونه‌برداری
					<Star />
				</h3>
				<div className="col-span-full grid grid-cols-1 gap-y-4 sm:grid-cols-2 sm:gap-x-6">
					{sealTypes.map(({ value: sealType, label }) => {
						const id = "seal-" + sealType;
						const items = (sealsByType[sealType] ?? []).filter(
							(item) => !selectedSeals.has(sealType + ":" + item.code),
						);
						return (
							<div key={sealType} className="space-y-2">
								<label htmlFor={id}>افزودن پلمپ {label}</label>
								<Select
									id={id}
									items={items}
									value=""
									onMutate={(value) => {
										const choice = items.find((item) => item.value === value);
										if (!choice) return;
										const current: SealEntry[] =
											getValues(QazvinIds.seals) ?? [];
										if (
											current.some(
												(entry) =>
													entry.sealType === sealType &&
													entry.seal === choice.code,
											)
										)
											return;
										setSeals([
											...current,
											{
												sealType,
												sealProductId: choice.productId,
												seal: choice.code,
											},
										]);
									}}
								/>
							</div>
						);
					})}
				</div>
				<ul
					className="col-span-full flex flex-wrap gap-2"
					aria-label="پلمپ‌های انتخاب‌شده"
				>
					{sealEntries.map((entry) => (
						<li
							key={entry.sealType + ":" + entry.seal}
							className="inline-flex items-center gap-2 rounded-md border px-2 py-1 text-xs"
						>
							<span>
								{sealTypeLabel(entry.sealType)}-{entry.seal}
							</span>
							<Button
								type="button"
								variant="outline"
								className="h-6 px-2 text-xs"
								aria-label={
									"حذف پلمپ " + sealTypeLabel(entry.sealType) + " " + entry.seal
								}
								onClick={() =>
									setSeals(
										sealEntries.filter(
											(item) =>
												item.sealType !== entry.sealType ||
												item.seal !== entry.seal,
										),
									)
								}
							>
								حذف
							</Button>
						</li>
					))}
				</ul>
				{sealNote ? (
					<p className="col-span-full text-sm text-muted-foreground">
						{sealNote}
					</p>
				) : null}
			</div>
			<div className="col-span-full space-y-4">
				<div className="flex items-center justify-between">
					<h3 className="text-sm font-semibold">
						ردیف‌های کالا
						<Star />
					</h3>
					<Button
						type="button"
						variant="outline"
						onClick={() => appendGoods(emptyGoodsRow())}
					>
						افزودن ردیف
					</Button>
				</div>
				{goodsFields.map((row, index) => {
					return (
						<div
							key={row.id}
							className="grid grid-cols-1 gap-y-4 rounded-xl border p-4 sm:grid-cols-12 sm:gap-x-6"
						>
							<TextInput
								label="شرح کالا"
								name={`${QazvinIds.goodsRows}.${index}.description`}
								className="col-span-full space-y-2"
							/>
							<TextInput
								label="مشخصات ظاهری و فیزیکی"
								name={`${QazvinIds.goodsRows}.${index}.specs`}
								className="col-span-full space-y-2 sm:col-span-6"
							/>
							<TextInput
								label="وزن ناخالص"
								name={`${QazvinIds.goodsRows}.${index}.weight`}
							/>
							<TextInput
								label="مقدار نمونه برداشته‌شده"
								name={`${QazvinIds.goodsRows}.${index}.sample`}
							/>
							<ChoiceField
								items={markingStatuses}
								label="نشانه گذاری"
								name={`${QazvinIds.goodsRows}.${index}.marking`}
							/>
							<TextInput
								label="تعداد بسته"
								name={`${QazvinIds.goodsRows}.${index}.packageCount`}
								className="col-span-full space-y-2 sm:col-span-6"
							/>
							<TextInput
								label="نوع بسته بندی"
								name={`${QazvinIds.goodsRows}.${index}.packageType`}
								className="col-span-full space-y-2 sm:col-span-6"
							/>
							{goodsFields.length > 1 ? (
								<div className="col-span-full">
									<Button
										type="button"
										variant="outline"
										onClick={() => removeGoods(index)}
									>
										حذف ردیف
									</Button>
								</div>
							) : null}
						</div>
					);
				})}
			</div>

			<ChoiceField
				items={photoStatuses}
				label="عکس برداری"
				name={QazvinIds.photoStatus}
			/>
			{photoStatus === "done" ? (
				<TextInput label="حداقل تعداد عکس" name={QazvinIds.minPhotos} />
			) : null}
			{photoStatus === "notDone" ? (
				<NoteField label="علت عدم عکس برداری" name={QazvinIds.noPhotoReason} />
			) : null}
			<ChoiceField
				items={mismatchStatuses}
				label="عدم انطباق محموله با اسناد گمرکی"
				name={QazvinIds.nonConformityStatus}
			/>
			{mismatch === "yes" ? (
				<NoteField
					label="شرح عدم انطباق"
					name={QazvinIds.nonConformityDescription}
				/>
			) : null}
			<NoteField label="نتیجه نهایی" name={QazvinIds.finalResult} />
			<input type="hidden" {...register(QazvinIds.serviceTitle)} />
			<input type="hidden" {...register(QazvinIds.branchId)} />
		</div>
	);
}

export { PhasePage };
