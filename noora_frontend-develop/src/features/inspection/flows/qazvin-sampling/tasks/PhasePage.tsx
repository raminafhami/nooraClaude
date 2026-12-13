"use client";

import { useEffect, useRef, useState } from "react";
import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { TariffCodeField } from "@/inspection/dispatcher-category/components/TariffCodeField";
import { toast } from "sonner";

import apiClient from "@/api/client";
import GetAllProducts from "@/api/products/getAllProducts";
import GetProductHistoryByProductAssignee from "@/api/products/getProductHistoryByProductAssignee";
import PutProductsHistory from "@/api/products/putProductHistory";
import { useLoggedInUser } from "@/auth/hooks/useLoggedInUser";
import { Buyer } from "@/buyers/models/Buyer";
import { getBuyerById } from "@/buyers/services/getBuyerById";
import { getBuyers } from "@/buyers/services/getBuyers";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Currency } from "@/enums/Currency";
import { addWatcherToInstance } from "@/felo/instances/services/addWatcherToInstance";
import { useTaskContext } from "@/felo/tasks/hooks/useTaskContext";
import { Task } from "@/felo/tasks/models/Task";
import { FinancialCategoryType } from "@/financial/financial-category/enums/FinancialCategoryType";
import { getFinancialCategories } from "@/financial/financial-category/services/getFinancialCategories";
import { createIncome } from "@/financial/incomes/services/createIncome";
import { DateInput } from "@/form/DateInput";
import { Input } from "@/form/Input";
import { Select, SelectDynamic } from "@/form/select";
import { Textarea } from "@/form/textarea";
import { getInspectors } from "@/inspection/services/getInspectors";
import { CaseType } from "@/inspection/models/CaseType";
import { User } from "@/identity/users/models/User";
import { EffectiveSamplingPrice } from "@/sampling-price/models/SamplingPrice";
import { getEffectiveSamplingPrices } from "@/sampling-price/services/getEffectiveSamplingPrices";
import { Head } from "@/ui/Head";
import { toCurrency } from "@/utils/String";

import {
	customsLocations,
	markingStatuses,
	mismatchStatuses,
	photoStatuses,
	QazvinIds,
	QAZVIN_PROCESS_KEY,
	samplingPlaces,
	sealTypes,
	shipmentTypes,
} from "../data/Ids";
import { schema } from "./PhaseSchema";

const setOptions = {
	shouldDirty: true,
	shouldTouch: true,
	shouldValidate: true,
} as const;

const FORM_PRODUCT_NAME = "فرم نمونه برداری";
const SEAL_PRODUCT_BY_TYPE: Record<string, string> = {
	label: "پلمپ برچسبی",
	strap: "پلمپ تسمه ای",
};

function emptySealEntry(seed?: { sealProductId?: string; seal?: string }) {
	return {
		sealProductId: seed?.sealProductId || "",
		seal: seed?.seal || "",
	};
}

function sealTypeLabel(value: string) {
	return sealTypes.find((item) => item.value === value)?.label || value;
}

function emptyGoodsRow(seed?: Record<string, any>) {
	const seals =
		Array.isArray(seed?.seals) && seed.seals.length
			? seed.seals.map((item: any) => emptySealEntry(item))
			: seed?.seal || seed?.sealProductId
				? [emptySealEntry({ seal: seed.seal, sealProductId: seed.sealProductId })]
				: [emptySealEntry()];
	return {
		description: seed?.description || "",
		specs: seed?.specs || "",
		weight: seed?.weight || "",
		sample: seed?.sample || "",
		sealType: seed?.sealType || "",
		seals,
		sealProductId: seals[0]?.sealProductId || "",
		seal: seals[0]?.seal || "",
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
			<label htmlFor={name}>{label}</label>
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
					<label htmlFor={field.name}>{label}</label>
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
	onPick,
	className,
}: {
	label: string;
	name: string;
	items: { value: string; label: string }[];
	onPick?: (value: string) => void;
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
					<label htmlFor={field.name}>{label}</label>
					<Select
						id={field.name}
						items={items}
						value={field.value}
						onMutate={(v) => {
							const next = v || "";
							setValue(field.name, next, setOptions);
							onPick?.(next);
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
					<label htmlFor={field.name}>{label}</label>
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
	const { hooks, task } = useTaskContext();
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
	const [formCodes, setFormCodes] = useState<{ value: string; label: string }[]>(
		[],
	);
	const [formCodeNote, setFormCodeNote] = useState("");
	const [prices, setPrices] = useState<EffectiveSamplingPrice[]>([]);
	const [warehouseProductIds, setWarehouseProductIds] = useState<
		Record<string, string>
	>({});
	const [sealsByType, setSealsByType] = useState<Record<string, SealChoice[]>>(
		{},
	);
	const [sealNote, setSealNote] = useState("");

	const samplerId = useWatch({ control, name: QazvinIds.samplerId });
	const buyerId = useWatch({ control, name: QazvinIds.buyerId });
	const goodsWatch = useWatch({ control, name: QazvinIds.goodsRows }) as
		| Array<Record<string, any>>
		| undefined;
	const samplingPlace = useWatch({ control, name: QazvinIds.samplingPlace });
	const formCode = useWatch({ control, name: QazvinIds.formCode });
	const photoStatus = useWatch({ control, name: QazvinIds.photoStatus });
	const mismatch = useWatch({ control, name: QazvinIds.nonConformityStatus });
	const serviceType = useWatch({ control, name: QazvinIds.serviceType });

	const placeLabel =
		samplingPlaces.find((item) => item.value === samplingPlace)?.label ||
		"شرح محل";

	useEffect(() => {
		if (goodsSeeded.current) return;
		goodsSeeded.current = true;
		const current = getValues(QazvinIds.goodsRows);
		if (Array.isArray(current) && current.length > 0) {
			replaceGoods(current.map((row: any) => emptyGoodsRow(row)));
			return;
		}
		replaceGoods([
			emptyGoodsRow({
				description: getValues(QazvinIds.goodsDescription) || "",
				specs: getValues(QazvinIds.physicalSpecs) || "",
				weight: getValues(QazvinIds.grossWeight) || "",
				sample: getValues(QazvinIds.sampleQuantity) || "",
				sealType: getValues(QazvinIds.sealType) || "",
				sealProductId: getValues(QazvinIds.sealProductId) || "",
				seal: getValues(QazvinIds.sealNumber) || "",
				marking: getValues(QazvinIds.marking) || "",
				packageCount: getValues(QazvinIds.packageCount) || "",
				packageType: getValues(QazvinIds.packageType) || "",
			}),
		]);
	}, [getValues, replaceGoods]);

	const rowSealTypes = Array.from(
		new Set(
			(goodsWatch || [])
				.map((row) => String(row?.sealType || "").trim())
				.filter(Boolean),
		),
	);

	useEffect(() => {
		let cancelled = false;

		(async () => {
			try {
				const [buyerList, samplerList, priceList] = await Promise.all([
					getBuyers(),
					getInspectors(identity.branchId).catch(() => [] as User[]),
					getEffectiveSamplingPrices(QAZVIN_PROCESS_KEY, new Date()).catch(
						() => [] as EffectiveSamplingPrice[],
					),
				]);
				if (cancelled) return;
				setBuyers(buyerList);
				setSamplers(samplerList);
				setPrices(priceList);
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
					setValue(
						QazvinIds.samplerName,
						self?.fullname || "",
						setOptions,
					);
					try {
						const response = await apiClient.get<{
							personnelCode?: string;
						}>({
							url: `/personnel/${identity.id}`,
						});
						if (!cancelled) {
							setValue(
								QazvinIds.inspectorPersonnelNo,
								response.result?.personnelCode || "",
								setOptions,
							);
						}
					} catch {
						if (!cancelled) {
							setValue(QazvinIds.inspectorPersonnelNo, "", setOptions);
						}
					}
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

		(async () => {
			try {
				const names = [FORM_PRODUCT_NAME, ...Object.values(SEAL_PRODUCT_BY_TYPE)];
				const results = await Promise.all(
					names.map((name) =>
						GetAllProducts({
							page: 0,
							size: 20,
							searchByName: name,
						}),
					),
				);

				if (cancelled) return;

				const next: Record<string, string> = {};
				names.forEach((name, index) => {
					const rows = results[index]?.result?.data ?? [];
					const match = rows.find(
						(row: { id?: string; name?: string }) => row.name === name,
					);
					if (match?.id) {
						next[name] = match.id;
					}
				});
				setWarehouseProductIds(next);
			} catch (err) {
				if (!cancelled) {
					setWarehouseProductIds({});
				}
			}
		})();

		return () => {
			cancelled = true;
		};
	}, []);

	useEffect(() => {
		let cancelled = false;

		(async () => {
			if (!samplerId) {
				setFormCodes([]);
				setFormCodeNote("ابتدا نمونه‌بردار را انتخاب کنید.");
				setSealsByType({});
				setSealNote("ابتدا نمونه‌بردار را انتخاب کنید.");
				return;
			}

			const formProductId = warehouseProductIds[FORM_PRODUCT_NAME];
			if (!formProductId) {
				setFormCodes([]);
				setFormCodeNote(`کالای «${FORM_PRODUCT_NAME}» در انبار تعریف نشده است.`);
			} else {
				try {
					const formHistory = await GetProductHistoryByProductAssignee({
						productId: formProductId,
						assigneeId: samplerId,
					});
					const nextFormCodes = (formHistory?.unUsedCodes || [])
						.map((code) => String(code))
						.map((code) => ({ value: code, label: code }));
					if (!cancelled) {
						setFormCodes(nextFormCodes);
						setFormCodeNote(
							nextFormCodes.length
								? ""
								: `برای نمونه‌بردار انتخاب‌شده از «${FORM_PRODUCT_NAME}» کد تخصیص نیافته است.`,
						);
					}
				} catch (err) {
					if (!cancelled) {
						setFormCodes([]);
						setFormCodeNote("فهرست کد فرم از انبار دریافت نشد.");
					}
				}
			}

			// Prefetch both seal products for this sampler (userId), not only
			// types already chosen on rows — so Biglari-style personnel issues appear.
			const sealTypesToLoad = Array.from(
				new Set([...Object.keys(SEAL_PRODUCT_BY_TYPE), ...rowSealTypes]),
			);

			try {
				const nextByType: Record<string, SealChoice[]> = {};
				let missingSealProduct = false;
				for (const typeValue of sealTypesToLoad) {
					const productName = SEAL_PRODUCT_BY_TYPE[typeValue];
					const productId = productName
						? warehouseProductIds[productName]
						: undefined;
					if (!productId) {
						if (productName) missingSealProduct = true;
						nextByType[typeValue] = [];
						continue;
					}

					const row = await GetProductHistoryByProductAssignee({
						productId,
						assigneeId: samplerId,
					});
					nextByType[typeValue] = (row?.unUsedCodes || []).map((code) => ({
						value: `${productId}:${code}`,
						label: `${productName} — ${code}`,
						productId,
						code: String(code),
					}));
				}
				if (cancelled) return;
				setSealsByType(nextByType);
				const anySeals = Object.values(nextByType).some((list) => list.length);
				if (missingSealProduct && !anySeals) {
					setSealNote("کالای پلمپ در انبار تعریف نشده است.");
				} else {
					setSealNote(
						anySeals
							? ""
							: "برای این نمونه‌بردار کد استفاده‌نشده‌ای از پلمپ‌های انبار اختصاص نیافته است.",
					);
				}
			} catch (err) {
				console.error(err);
				if (!cancelled) {
					setSealsByType({});
					setSealNote("فهرست پلمپ انبار دریافت نشد.");
				}
			}
		})();

		return () => {
			cancelled = true;
		};
	}, [samplerId, rowSealTypes.join("|"), warehouseProductIds]);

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
						if (key === QazvinIds.goodsRows || key === QazvinIds.customsTariffNos) continue;
						if (data[key] === undefined || data[key] === null) {
							data[key] = "";
						}
					}

					const rows = goodsRows
						.map((row) => {
							const seals = (
								Array.isArray(row.seals) ? row.seals : [emptySealEntry(row)]
							).filter(
								(entry) =>
									String(entry.seal || "").trim() ||
									String(entry.sealProductId || "").trim(),
							);
							const normalized = emptyGoodsRow({
								...row,
								seals: seals.length ? seals : [emptySealEntry()],
							});
							return normalized;
						})
						.filter((row) =>
							Object.entries(row || {}).some(([key, value]) => {
								if (key === "seals") {
									return (value as any[])?.some(
										(entry) =>
											String(entry?.seal || "").trim() ||
											String(entry?.sealProductId || "").trim(),
									);
								}
								return String(value || "").trim();
							}),
						);
					data[QazvinIds.goodsRows] = rows;
					const first = rows[0];
					if (first) {
						data[QazvinIds.goodsDescription] = first.description || "";
						data[QazvinIds.physicalSpecs] = first.specs || "";
						data[QazvinIds.grossWeight] = first.weight || "";
						data[QazvinIds.sealType] = first.sealType || "";
						data[QazvinIds.sealNumber] = first.seal || "";
						data[QazvinIds.sealProductId] = first.sealProductId || "";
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

					data[QazvinIds.caseType] = CaseType.Official;
					data["CaseType"] = CaseType.Official;
					if (!data[QazvinIds.branchId] && identity.branchId) {
						data[QazvinIds.branchId] = identity.branchId;
					}
					data["BranchId"] = data[QazvinIds.branchId] || identity.branchId || "";
					if (data[QazvinIds.buyerId]) {
						const buyer = await getBuyerById(data[QazvinIds.buyerId]);
						if (!buyer) {
							throw new Error("خریدار این پرونده پیدا نشد.");
						}
						data["Buyer"] = buyer;
					}

					const offered = await getEffectiveSamplingPrices(
						task.processKey || QAZVIN_PROCESS_KEY,
						new Date(),
					).catch(() => [] as EffectiveSamplingPrice[]);
					const selected = offered.find((item) => item.id === data[QazvinIds.serviceType]);
					if (offered.length > 0 && !selected) {
						throw new Error("نوع خدمت را از فهرست قیمت نمونه‌برداری انتخاب کنید.");
					}
					if (selected) {
						data[QazvinIds.serviceTitle] = selected.title;
						const basePrice =
							Number(data[QazvinIds.servicePrice]) || Number(selected.price) || 0;
						data[QazvinIds.servicePrice] = String(basePrice);
						const quantity = Number(data[QazvinIds.sampleQuantity]) || 1;
						const category = await getFinancialCategories({
							filters: { type: FinancialCategoryType.Income, key: "sampling" },
						}).then((categories) => categories.at(0));
						if (!category) {
							throw new Error("عنوان درآمدی نمونه برداری یافت نشد.");
						}
						await createIncome({
							instanceId: task.instanceId,
							title: category.title,
							categoryId: category.id,
							amount: basePrice * quantity,
							currency: Currency.Rial,
							currencyRate: 1,
							description: "",
						});
					}

					const usedSeals = new Map<string, number[]>();
					for (const row of rows) {
						const entries = Array.isArray(row.seals)
							? row.seals
							: [emptySealEntry(row)];
						for (const entry of entries) {
							const sealCode = Number(entry.seal);
							if (entry.sealProductId && Number.isFinite(sealCode)) {
								const codes = usedSeals.get(entry.sealProductId) || [];
								if (!codes.includes(sealCode)) codes.push(sealCode);
								usedSeals.set(entry.sealProductId, codes);
							}
						}
					}
					if (usedSeals.size) {
						await PutProductsHistory({
							historyItems: [...usedSeals.entries()].map(
								([productId, usedCodes]) => ({ productId, usedCodes }),
							),
						});
					}

					if (data[QazvinIds.samplerId]) {
						await addWatcherToInstance(task.instanceId, data[QazvinIds.samplerId]);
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

	async function applySampler(id: string) {
		const sampler = samplers.find((item) => item.id === id);
		setValue(QazvinIds.samplerId, id, setOptions);
		setValue(QazvinIds.samplerName, sampler?.fullname || "", setOptions);
		if (!id) {
			setValue(QazvinIds.inspectorPersonnelNo, "", setOptions);
			return;
		}
		try {
			const response = await apiClient.get<{ personnelCode?: string }>({
				url: `/personnel/${id}`,
			});
			setValue(
				QazvinIds.inspectorPersonnelNo,
				response.result?.personnelCode || "",
				setOptions,
			);
		} catch {
			setValue(QazvinIds.inspectorPersonnelNo, "", setOptions);
		}
	}

	const selectedPrice = prices.find((item) => item.id === serviceType);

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
					«پلمپ تسمه ای» فقط از خروج انبار به همان پرسنل (userId) خوانده می‌شوند.
				</AlertDescription>
			</Alert>

			<div className="col-span-full space-y-2 sm:col-span-6">
				<label htmlFor={QazvinIds.buyerId}>خریدار/صاحب کالا</label>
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
								(buyer.name.toLowerCase().includes(q) ||
									buyer.nameEn.toLowerCase().includes(q) ||
									buyer.nationalCode?.includes(q) ||
									buyer.economicCode?.includes(q)),
						);
					}}
				/>
			</div>
			<input type="hidden" {...register(QazvinIds.buyerId)} />
			<input type="hidden" {...register(QazvinIds.buyerName)} />
			<TextInput label="آدرس" name={QazvinIds.buyerAddress} readOnly />
			<TextInput
				label="شناسه ملی"
				name={QazvinIds.buyerNationalId}
				dir="ltr"
				readOnly
			/>
			<TextInput
				label="کد اقتصادی"
				name={QazvinIds.buyerEconomicCode}
				dir="ltr"
				readOnly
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
						<TariffCodeField codes={field.value ?? []} onChange={field.onChange} />
					)}
				/>
			</div>
			<DateField label="تاریخ اظهارنامه" name={QazvinIds.declarationDate} />
			<TextInput label="شماره قبض انبار" name={QazvinIds.warehouseReceiptNo} />
			<DateField label="تاریخ قبض انبار" name={QazvinIds.warehouseReceiptDate} />
			<ChoiceField
				items={prices.map((item) => ({
					value: item.id,
					label: `${item.title} — ${toCurrency(String(item.price))} ریال`,
				}))}
				label="نوع خدمت"
				name={QazvinIds.serviceType}
				onPick={(id) => {
					const price = prices.find((item) => item.id === id);
					setValue(QazvinIds.serviceTitle, price?.title || "", setOptions);
					setValue(
						QazvinIds.servicePrice,
						price ? String(price.price) : "",
						setOptions,
					);
				}}
			/>
			<div className="col-span-full text-sm text-muted-foreground sm:col-span-6 lg:col-span-3">
				{prices.length === 0
					? "برای این فرایند هنوز قیمتی در تب قیمت‌گذاری ثبت نشده. فرم باز می‌ماند."
					: selectedPrice
						? `قیمت پایه: ${toCurrency(String(selectedPrice.price))} ریال`
						: "قیمت را از تب قیمت‌گذاری نمونه‌برداری انتخاب کنید."}
			</div>

			<Controller
				control={control}
				name={QazvinIds.samplerId}
				render={({ field }) => (
					<div className="col-span-full space-y-2 sm:col-span-6 lg:col-span-3">
						<label htmlFor={field.name}>نام بازرس/نمونه‌بردار</label>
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
				readOnly
			/>

			<div className="col-span-full space-y-4">
				<div className="flex items-center justify-between">
					<h3 className="text-sm font-semibold">ردیف‌های کالا</h3>
					<Button
						type="button"
						variant="outline"
						onClick={() => appendGoods(emptyGoodsRow())}
					>
						افزودن ردیف
					</Button>
				</div>
				{goodsFields.map((row, index) => {
					const current = goodsWatch?.[index] || {};
					const rowSealType = String(current.sealType || "");
					const seals = sealsByType[rowSealType] || [];
					const sealEntries = Array.isArray(current.seals)
						? current.seals
						: [emptySealEntry(current)];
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
							<div className="col-span-full grid grid-cols-1 gap-y-4 sm:grid-cols-2 sm:gap-x-6">
								<ChoiceField
									className="space-y-2"
									items={sealTypes}
									label="نوع پلمپ"
									name={`${QazvinIds.goodsRows}.${index}.sealType`}
								/>
								<Controller
									control={control}
									name={`${QazvinIds.goodsRows}.${index}.seal`}
									render={({ field }) => {
										const sealKey =
											current.sealProductId && current.seal
												? `${current.sealProductId}:${current.seal}`
												: "";
										const sealItems = seals.map((item) => ({
											value: item.value,
											label: item.label,
										}));
										if (sealKey && !sealItems.some((item) => item.value === sealKey)) {
											sealItems.unshift({ value: sealKey, label: current.seal });
										}

										return (
											<div className="space-y-2">
												<label htmlFor={field.name}>شماره پلمپ</label>
												<Select
													id={field.name}
													items={sealItems}
													value={sealKey || field.value || ""}
													onMutate={(v) => {
														const choice = seals.find((item) => item.value === v);
														if (!choice) return;
														const alreadyAdded = sealEntries.some(
															(entry: any) =>
																entry.sealProductId === choice.productId &&
																entry.seal === choice.code,
														);
														const next = alreadyAdded
															? sealEntries
															: [
																	...sealEntries.filter(
																		(entry: any) =>
																			String(entry.seal || "").trim() ||
																			String(entry.sealProductId || "").trim(),
																	),
																	{
																		sealProductId: choice.productId,
																		seal: choice.code,
																	},
																];
														setValue(
															`${QazvinIds.goodsRows}.${index}.seals`,
															next,
															setOptions,
														);
														setValue(
															`${QazvinIds.goodsRows}.${index}.sealProductId`,
															"",
															setOptions,
														);
														setValue(
															`${QazvinIds.goodsRows}.${index}.seal`,
															"",
															setOptions,
														);
													}}
												/>
											</div>
										);
									}}
								/>
							</div>
							<div className="col-span-full flex flex-wrap gap-2">
								{sealEntries
									.filter(
										(entry: any) =>
											String(entry?.seal || "").trim() &&
											String(entry?.sealProductId || "").trim(),
									)
									.map((entry: any, sealIndex: number) => (
										<div
											key={`${row.id}-chip-${sealIndex}`}
											className="inline-flex items-center gap-2 rounded-md border px-2 py-1 text-xs"
										>
											<span>
												{sealTypeLabel(rowSealType)} / {entry.seal}
											</span>
											<Button
												type="button"
												variant="outline"
												className="h-6 px-2 text-xs"
												onClick={() => {
													const next = sealEntries.filter(
														(_: any, i: number) => i !== sealIndex,
													);
													setValue(
														`${QazvinIds.goodsRows}.${index}.seals`,
														next.length ? next : [emptySealEntry()],
														setOptions,
													);
													setValue(
														`${QazvinIds.goodsRows}.${index}.sealProductId`,
														next[0]?.sealProductId || "",
														setOptions,
													);
													setValue(
														`${QazvinIds.goodsRows}.${index}.seal`,
														next[0]?.seal || "",
														setOptions,
													);
												}}
											>
												حذف
											</Button>
										</div>
									))}
							</div>
							{sealNote ? (
								<p className="col-span-full text-sm text-muted-foreground">
									{sealNote}
								</p>
							) : null}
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
							<input
								type="hidden"
								{...register(`${QazvinIds.goodsRows}.${index}.sealProductId`)}
							/>
							<input
								type="hidden"
								{...register(`${QazvinIds.goodsRows}.${index}.seal`)}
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
			<input type="hidden" {...register(QazvinIds.sealProductId)} />
			<input type="hidden" {...register(QazvinIds.serviceTitle)} />
			<input type="hidden" {...register(QazvinIds.servicePrice)} />
			<input type="hidden" {...register(QazvinIds.branchId)} />
			<input type="hidden" {...register(QazvinIds.caseType)} />
		</div>
	);
}

export { PhasePage };
