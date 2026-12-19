import { z } from "zod";
import { getDispatcherCategoryByCode } from "../services/getDispatcherCategoryByCode";

export const TARIFF_CODE_PATTERN = /^\d{8}$/;
export const TARIFF_CODE_INVALID_MESSAGE = "کد تعرفه گمرکی باید ۸ رقم باشد.";
export const TARIFF_CODE_NOT_FOUND_MESSAGE = "کد تعرفه مورد نظر یافت نشد.";

export function splitTariffCodes(value?: string | null): string[] {
	return [
		...new Set(
			(value ?? "")
				.split(/[,،\r\n]+/)
				.map((code) => code.trim())
				.filter(Boolean),
		),
	];
}

export function isValidTariffCode(code: string): boolean {
	return TARIFF_CODE_PATTERN.test(code);
}

/** Returns an error message when any code is not an 8-digit HS tariff. */
export function validateTariffCodesValue(
	value?: string | null,
	options?: { required?: boolean },
): true | string {
	const codes = splitTariffCodes(value);
	if (options?.required && codes.length === 0) {
		return "افزودن حداقل یک مورد الزامی است.";
	}
	if (codes.some((code) => !isValidTariffCode(code))) {
		return TARIFF_CODE_INVALID_MESSAGE;
	}
	return true;
}

export async function validateTariffCoverage(codes: string[]): Promise<true | string> {
	const format = validateTariffCodesValue(codes.join(","));
	if (format !== true) return format;
	try {
		const results = await Promise.all(codes.map(getDispatcherCategoryByCode));
		const rejected = codes.filter((_, index) => !results[index].existInYourDomainCode);
		return rejected.length
			? `کدهای تعرفه خارج از دامنه شرکت: ${rejected.join("، ")}`
			: true;
	} catch {
		return "استعلام تعرفه انجام نشد. دوباره تلاش کنید.";
	}
}

/** Zod schema for a comma/newline-separated list of 8-digit HS codes. */
export const tariffCodesStringSchema = z.string().superRefine((value, ctx) => {
	const result = validateTariffCodesValue(value);
	if (result !== true) {
		ctx.addIssue({ code: z.ZodIssueCode.custom, message: result });
	}
});

export const tariffCodeItemSchema = z
	.string()
	.regex(TARIFF_CODE_PATTERN, TARIFF_CODE_INVALID_MESSAGE);
