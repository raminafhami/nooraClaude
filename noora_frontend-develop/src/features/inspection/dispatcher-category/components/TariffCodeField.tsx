"use client";

import { useEffect, useState } from "react";
import { FaPlus } from "react-icons/fa6";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { toEnglishNum } from "@/utils/string/toEnglishNum";

import {
	getDispatcherCategoryByCode,
	GetDispatcherCategoryByCodeReturn,
} from "../services/getDispatcherCategoryByCode";
import {
	isValidTariffCode,
	splitTariffCodes,
	TARIFF_CODE_INVALID_MESSAGE,
	TARIFF_CODE_NOT_FOUND_MESSAGE,
} from "../utils/tariffCode";
import {
	CustomsTariffNosItemList,
	TariffLookupResult,
} from "./tariff-lookup/CustomsTariffNosItemList";

export {
	TARIFF_CODE_INVALID_MESSAGE,
	TARIFF_CODE_PATTERN,
	isValidTariffCode,
	splitTariffCodes,
	validateTariffCodesValue,
} from "../utils/tariffCode";

function digitsOnly(value: string) {
	return (toEnglishNum(value) ?? "").replace(/\D/g, "").slice(0, 8);
}

export function TariffCodeField({
	codes,
	onChange,
	required,
	label = "کد تعرفه گمرکی",
	compact,
	pending,
	onPendingChange,
}: {
	codes: string[];
	onChange?: (codes: string[]) => void;
	required?: boolean;
	label?: string;
	compact?: boolean;
	pending?: string;
	onPendingChange?: (value: string) => void;
}) {
	const [uncontrolledDraft, setUncontrolledDraft] = useState("");
	const draft = pending ?? uncontrolledDraft;
	const setDraft = onPendingChange ?? setUncontrolledDraft;
	const code = digitsOnly(draft);
	const duplicate = Boolean(code && codes.includes(code));
	const formatValid = isValidTariffCode(code);
	// Only the tariff draft itself gates this button — never goods/pendingListItem.
	const canAdd = Boolean(onChange) && formatValid && !duplicate;

	const [lookup, setLookup] = useState<
		GetDispatcherCategoryByCodeReturn | null | undefined
	>();
	const [lookupError, setLookupError] = useState("");
	const [adding, setAdding] = useState(false);

	useEffect(() => {
		if (!formatValid) {
			setLookup(undefined);
			setLookupError("");
			return;
		}
		let cancelled = false;
		setLookup(undefined);
		setLookupError("");
		getDispatcherCategoryByCode(code)
			.then((data) => {
				if (cancelled) return;
				setLookup(data);
				if (!data.categories.length) {
					setLookupError(TARIFF_CODE_NOT_FOUND_MESSAGE);
				}
			})
			.catch(() => {
				if (cancelled) return;
				setLookup(null);
				setLookupError("استعلام تعرفه انجام نشد. دوباره تلاش کنید.");
			});
		return () => {
			cancelled = true;
		};
	}, [code, formatValid]);

	async function add() {
		if (!onChange || !formatValid || duplicate || adding) return;
		setLookupError("");
		let result = lookup;
		if (result === undefined) {
			setAdding(true);
			try {
				result = await getDispatcherCategoryByCode(code);
				setLookup(result);
			} catch {
				setLookup(null);
				setLookupError("استعلام تعرفه انجام نشد. دوباره تلاش کنید.");
				setAdding(false);
				return;
			}
			setAdding(false);
		}
		if (!result) {
			setLookupError("استعلام تعرفه انجام نشد. دوباره تلاش کنید.");
			return;
		}
		if (!result.categories.length) {
			setLookupError(TARIFF_CODE_NOT_FOUND_MESSAGE);
			return;
		}
		if (!result.existInYourDomainCode) {
			setLookupError(`کد تعرفه ${code} خارج از دامنه شرکت است.`);
			return;
		}
		onChange([...codes, code]);
		setDraft("");
		setLookup(undefined);
		setLookupError("");
	}

	return (
		<div className="relative min-w-0 max-w-full space-y-2">
			<span className="text-sm font-medium">
				{label}
				{required && <span className="text-red-600"> *</span>}
			</span>
			{onChange && (
				<div className="flex min-w-0 items-center gap-2">
					<Input
						className="min-w-0 flex-1 font-mono"
						dir="ltr"
						inputMode="numeric"
						maxLength={8}
						autoComplete="off"
						aria-label={label}
						ref={(input) => input?.setCustomValidity(draft && !(pending !== undefined && lookup?.existInYourDomainCode)
							? lookup?.existInYourDomainCode === false
								? "کد تعرفه خارج از دامنه شرکت است. آن را اصلاح یا حذف کنید."
								: "کد تعرفه واردشده را اضافه یا پاک کنید."
							: "")}
						value={draft}
						onChange={(event) => setDraft(digitsOnly(event.target.value))}
						onKeyDown={(event) => {
							if (event.key === "Enter") {
								event.preventDefault();
								event.stopPropagation();
								void add();
							}
						}}
					/>
					<Button
						className="shrink-0 gap-1"
						size="xs"
						type="button"
						variant="outline"
						disabled={!canAdd}
						data-testid="add-tariff-code"
						onClick={() => void add()}
					>
						<FaPlus size={10} />
						<span>افزودن</span>
					</Button>
				</div>
			)}
			{draft && !formatValid && (
				<p className="text-xs text-muted-foreground">
					{TARIFF_CODE_INVALID_MESSAGE}
				</p>
			)}
			{duplicate && (
				<p className="text-xs text-muted-foreground">این کد قبلاً اضافه شده است.</p>
			)}
			{formatValid && (adding || lookup === undefined || lookup || lookupError) && (
				<div
					className="min-w-0 max-w-full rounded-lg border bg-popover p-3 shadow-sm"
					data-testid="tariff-lookup-panel"
				>
					{adding || lookup === undefined ? (
						<div className="flex items-center gap-2 text-sm text-muted-foreground">
							<Spinner size="xs" />
							<span>در حال استعلام…</span>
						</div>
					) : (
						<>
							{lookupError && (
								<p className="text-sm text-destructive">{lookupError}</p>
							)}
							{lookup && (
								<div className="min-w-0 space-y-2">
									<Badge
										className={
											lookup.existInYourDomainCode
												? "bg-green-100 text-green-900"
												: "bg-red-100 text-red-900"
										}
									>
										{lookup.existInYourDomainCode
											? "در دامنه شرکت"
											: "خارج از دامنه شرکت"}
									</Badge>
									<TariffLookupResult result={lookup} />
								</div>
							)}
						</>
					)}
				</div>
			)}
			{codes.length ? (
				<CustomsTariffNosItemList
					codes={codes}
					compact={compact}
					onItemRemove={
						onChange &&
						((item) => onChange(codes.filter((entry) => entry !== item)))
					}
				/>
			) : (
				<div className="text-sm text-muted-foreground">
					هنوز هیچ کد تعرفه‌ای اضافه نشده است.
				</div>
			)}
		</div>
	);
}

export function TariffCodeStringField({
	value,
	onChange,
	separator = ",",
	...props
}: Omit<React.ComponentProps<typeof TariffCodeField>, "codes" | "onChange"> & {
	value?: string | null;
	onChange?: (value: string) => void;
	separator?: string;
}) {
	return (
		<TariffCodeField
			{...props}
			codes={splitTariffCodes(value)}
			onChange={onChange && ((codes) => onChange(codes.join(separator)))}
		/>
	);
}
