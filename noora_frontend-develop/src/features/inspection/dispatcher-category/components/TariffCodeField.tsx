"use client";

import dynamic from "next/dynamic";
import { FaPlus } from "react-icons/fa6";

import { Button } from "@/components/ui/button";
import { useDialogs } from "@/components/ui/dialog/use-dialogs";
import {
	splitTariffCodes,
} from "../utils/tariffCode";
import { CustomsTariffNosItemList } from "./tariff-lookup/CustomsTariffNosItemList";

const CustomsTariffNoAddDialog = dynamic(
	() => import("./tariff-lookup/CustomsTariffNoAddDialog"),
);

export {
	TARIFF_CODE_INVALID_MESSAGE,
	TARIFF_CODE_PATTERN,
	isValidTariffCode,
	splitTariffCodes,
	validateTariffCodesValue,
} from "../utils/tariffCode";

export function TariffCodeField({
	codes,
	onChange,
	required,
	label = "کد تعرفه گمرکی",
}: {
	codes: string[];
	onChange?: (codes: string[]) => void;
	required?: boolean;
	label?: string;
}) {
	const dialogs = useDialogs();

	return (
		<div className="min-w-0 max-w-full space-y-2">
			<div className="flex flex-wrap items-center gap-3">
				<span className="text-sm font-medium">
					{label}
					{required && <span className="text-red-600"> *</span>}
				</span>
				{onChange && (
					<Button
						className="gap-1"
						size="xs"
						type="button"
						variant="outline"
						onClick={async () => {
							const code = await dialogs.open(CustomsTariffNoAddDialog, {
								lookupOnly: false,
							});
							if (code && !codes.includes(code)) onChange([...codes, code]);
						}}
					>
						<FaPlus size={10} />
						<span>افزودن</span>
					</Button>
				)}
			</div>
			{codes.length ? (
				<CustomsTariffNosItemList
					codes={codes}
					onItemRemove={
						onChange &&
						((code) => onChange(codes.filter((item) => item !== code)))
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
