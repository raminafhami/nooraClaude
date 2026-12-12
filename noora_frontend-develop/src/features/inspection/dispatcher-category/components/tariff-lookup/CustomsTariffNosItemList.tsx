"use client";

import { useEffect, useState } from "react";
import { FaAngleLeft, FaRotate, FaX } from "react-icons/fa6";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Numeric } from "@/components/ui/numeric";
import { Spinner } from "@/components/ui/spinner";

import { dispatcherCategoryTypes } from "../../enums/DispatcherCategoryType";
import {
	getDispatcherCategoryByCode,
	GetDispatcherCategoryByCodeReturn,
} from "../../services/getDispatcherCategoryByCode";
import {
	TARIFF_CODE_OUT_OF_DOMAIN_MESSAGE,
	TARIFF_CODE_PATTERN,
} from "../../utils/tariffCode";

export function TariffLookupResult({
	result,
}: {
	result: GetDispatcherCategoryByCodeReturn;
}) {
	return (
		<div className="space-y-2">
			<Badge
				className={
					result.existInYourDomainCode
						? "bg-green-100 text-green-900"
						: "bg-red-100 text-red-900"
				}
			>
				{result.existInYourDomainCode ? "در دامنه شرکت" : "خارج از دامنه شرکت"}
			</Badge>
			{result.categories.length ? (
				<ul className="space-y-1 ps-3 text-sm">
					{result.categories.map((category, index) => (
						<li key={index} className="flex flex-wrap items-center gap-1">
							<FaAngleLeft />
							<span>
								{dispatcherCategoryTypes[category.type]?.title ?? category.type}
							</span>
							<Numeric value={category.domainCode} />
							<span>{category.inspectionDomain}</span>
							{category.activeForCompany && (
								<Badge className="bg-green-100 text-green-900">
									فعال برای شرکت
								</Badge>
							)}
						</li>
					))}
				</ul>
			) : (
				<p className="text-sm text-muted-foreground">
					هیچ گروه کالایی با این کد مطابقت ندارد.
				</p>
			)}
		</div>
	);
}

function TariffLookupItem({
	code,
	onRemove,
}: {
	code: string;
	onRemove?: () => void;
}) {
	const [attempt, setAttempt] = useState(0);
	const [result, setResult] =
		useState<GetDispatcherCategoryByCodeReturn | null>();
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const valid = TARIFF_CODE_PATTERN.test(code);

	useEffect(() => {
		if (!valid) return;
		let cancelled = false;
		setResult(undefined);
		setErrorMessage(null);
		getDispatcherCategoryByCode(code)
			.then((data) => {
				if (cancelled) return;
				if (!data.existInYourDomainCode) {
					setResult(null);
					setErrorMessage(TARIFF_CODE_OUT_OF_DOMAIN_MESSAGE);
					return;
				}
				setResult(data);
			})
			.catch((err: any) => {
				if (cancelled) return;
				setResult(null);
				setErrorMessage(
					(typeof err?.message === "string" && err.message) ||
						"استعلام انجام نشد.",
				);
			});
		return () => {
			cancelled = true;
		};
	}, [attempt, code, valid]);

	return (
		<div className="space-y-1">
			<div className="flex flex-wrap items-center gap-2">
				<Numeric className="underline" value={code} />
				{valid && result === undefined && !errorMessage && (
					<Spinner size="xs" />
				)}
				{result === null && (
					<Button
						size="xs"
						variant="outline"
						type="button"
						onClick={() => setAttempt(attempt + 1)}
					>
						<FaRotate />
						تلاش دوباره
					</Button>
				)}
				{onRemove && (
					<Button
						size="icon"
						variant="link"
						type="button"
						aria-label={`حذف ${code}`}
						onClick={onRemove}
					>
						<FaX size={10} />
					</Button>
				)}
			</div>
			{!valid && (
				<p className="text-xs text-red-600" role="alert">
					کد ذخیره‌شده ۸ رقمی نیست.
				</p>
			)}
			{errorMessage && (
				<p className="text-xs text-red-600" role="alert">
					{errorMessage}
				</p>
			)}
			{result && <TariffLookupResult result={result} />}
		</div>
	);
}

export function CustomsTariffNosItemList({
	codes,
	onItemRemove,
}: {
	codes: string[];
	onItemRemove?: (code: string) => void;
}) {
	return (
		<div className="space-y-2">
			{[...new Set(codes)].map((code) => (
				<TariffLookupItem
					key={code}
					code={code}
					onRemove={onItemRemove && (() => onItemRemove(code))}
				/>
			))}
		</div>
	);
}
