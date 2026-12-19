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
import { TARIFF_CODE_PATTERN } from "../../utils/tariffCode";

export function TariffLookupResult({
	result,
}: {
	result: GetDispatcherCategoryByCodeReturn;
}) {
	return (
		<div className="min-w-0 space-y-2">
			{result.categories.length ? (
				<ul className="space-y-1 ps-1 text-xs text-muted-foreground">
					{result.categories.map((category, index) => (
						<li
							key={index}
							className="flex min-w-0 flex-wrap items-center gap-1 break-words"
						>
							<FaAngleLeft className="shrink-0" />
							<span className="break-words">
								{dispatcherCategoryTypes[category.type]?.title ?? category.type}
							</span>
							<Numeric value={category.domainCode} />
							<span className="break-words">{category.inspectionDomain}</span>
							{category.activeForCompany && (
								<Badge className="shrink-0 bg-green-100 text-green-900">
									فعال برای شرکت
								</Badge>
							)}
						</li>
					))}
				</ul>
			) : (
				<p className="text-xs text-muted-foreground">
					هیچ گروه کالایی با این کد مطابقت ندارد.
				</p>
			)}
		</div>
	);
}

function TariffLookupItem({
	code,
	onRemove,
	compact,
}: {
	code: string;
	onRemove?: () => void;
	compact?: boolean;
}) {
	const [attempt, setAttempt] = useState(0);
	const [result, setResult] =
		useState<GetDispatcherCategoryByCodeReturn | null>();
	const valid = TARIFF_CODE_PATTERN.test(code);

	useEffect(() => {
		if (!valid) return;
		let cancelled = false;
		setResult(undefined);
		getDispatcherCategoryByCode(code)
			.then((data) => {
				if (!cancelled) setResult(data);
			})
			.catch(() => {
				if (!cancelled) setResult(null);
			});
		return () => {
			cancelled = true;
		};
	}, [attempt, code, valid]);

	const domainBadge =
		valid && result ? (
			<Badge
				className={
					result.existInYourDomainCode
						? "shrink-0 bg-green-100 text-green-900"
						: "shrink-0 bg-red-100 text-red-900"
				}
			>
				{result.existInYourDomainCode ? "در دامنه شرکت" : "خارج از دامنه شرکت"}
			</Badge>
		) : null;

	return (
		<div className="min-w-0 max-w-full rounded-lg border bg-muted/30 p-3">
			<div className="flex min-w-0 flex-wrap items-center gap-2">
				<Badge variant="secondary" className="max-w-full shrink-0 font-mono">
					<Numeric className="break-all" value={code} />
				</Badge>
				{valid && result === undefined && <Spinner size="xs" />}
				{domainBadge}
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
						className="ms-auto shrink-0"
						aria-label={`حذف ${code}`}
						onClick={onRemove}
					>
						<FaX size={10} />
					</Button>
				)}
			</div>
			{!valid && (
				<p className="mt-2 text-xs text-muted-foreground">
					کد ذخیره‌شده ۸ رقمی نیست.
				</p>
			)}
			{result === null && (
				<p className="mt-2 text-xs text-muted-foreground">استعلام انجام نشد.</p>
			)}
			{result && compact && result.existInYourDomainCode && (
				<p className="mt-2 text-xs">
					{[...new Set(result.categories.filter((group) => group.activeForCompany)
						.map((group) => group.inspectionDomain || group.domainCode))].join("، ")}
				</p>
			)}
			{result && !compact && (
				<div className="mt-2 min-w-0 border-t pt-2">
					<TariffLookupResult result={result} />
				</div>
			)}
		</div>
	);
}

export function CustomsTariffNosItemList({
	codes,
	onItemRemove,
	compact,
}: {
	codes: string[];
	onItemRemove?: (code: string) => void;
	compact?: boolean;
}) {
	return (
		<div className="flex min-w-0 max-w-full flex-col gap-2">
			{[...new Set(codes)].map((code) => (
				<TariffLookupItem
					key={code}
					code={code}
					compact={compact}
					onRemove={onItemRemove && (() => onItemRemove(code))}
				/>
			))}
		</div>
	);
}