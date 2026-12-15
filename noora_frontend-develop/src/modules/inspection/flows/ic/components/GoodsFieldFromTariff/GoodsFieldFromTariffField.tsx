"use client";

import { useEffect, useState } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";

import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import {
	ResolvedGoodsField,
	resolveGoodsFieldFromTariffCodes,
} from "@/inspection/dispatcher-category/utils/resolveGoodsFieldFromTariffCodes";

import { icFormFieldClass } from "../../icFormLayout";
import { ids } from "../../models/Ids";

/**
 * Replaces the manual GoodsField select: derives گروه کالایی / نوع کالاها
 * from the current HS tariff codes and writes GoodsField into the form.
 */
export function GoodsFieldFromTariffField({
	required = true,
	label = "نوع کالاها:",
	className = icFormFieldClass,
}: {
	required?: boolean;
	label?: string;
	className?: string;
}) {
	const { control, setValue } = useFormContext();
	const tariffValue = useWatch({ control, name: ids.goodsCustomTariffNos });
	const [resolved, setResolved] = useState<ResolvedGoodsField | null>(null);
	const [loading, setLoading] = useState(false);

	useEffect(() => {
		let cancelled = false;

		async function run() {
			const codes = String(tariffValue ?? "").trim();
			if (!codes) {
				if (!cancelled) {
					setResolved(null);
					setValue(ids.goodsField, "", {
						shouldDirty: true,
						shouldValidate: true,
					});
				}
				return;
			}

			setLoading(true);
			try {
				const next = await resolveGoodsFieldFromTariffCodes(codes);
				if (cancelled) return;
				setResolved(next);
				setValue(ids.goodsField, next?.id || "", {
					shouldDirty: true,
					shouldValidate: true,
				});
			} finally {
				if (!cancelled) setLoading(false);
			}
		}

		void run();
		return () => {
			cancelled = true;
		};
	}, [tariffValue, setValue]);

	const display =
		resolved?.title ||
		(loading
			? "در حال تشخیص گروه کالایی…"
			: "با وارد کردن کد تعرفه مشخص می‌شود");

	return (
		<div className={className}>
			<label htmlFor={ids.goodsField}>{label}</label>
			<Controller
				control={control}
				name={ids.goodsField}
				rules={{
					validate: (value) =>
						!required ||
						!!value ||
						"گروه کالایی از روی کد تعرفه تشخیص داده نشد.",
				}}
				render={({ fieldState }) => (
					<>
						<div className="relative mt-2">
							<Input
								id={ids.goodsField}
								readOnly
								value={display}
								className="cursor-default bg-muted/40 text-foreground"
							/>
							{loading && (
								<div className="absolute inset-y-0 end-3 flex items-center">
									<Spinner size="xs" />
								</div>
							)}
						</div>
						{fieldState.error?.message && (
							<p role="alert" className="mt-1 text-sm text-red-600">
								{fieldState.error.message}
							</p>
						)}
						{!loading &&
							resolved &&
							!resolved.id &&
							resolved.inspectionDomain && (
								<p className="mt-1 text-xs text-amber-700">
									گروه «{resolved.inspectionDomain}» در فهرست نوع کالاها پیدا
									نشد؛ کد تعرفه را بررسی کنید.
								</p>
							)}
					</>
				)}
			/>
		</div>
	);
}
