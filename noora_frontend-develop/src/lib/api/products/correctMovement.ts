import apiClient from "../client";

export function digits(value: string) {
	return value
		.replace(/[۰-۹٠-٩]/g, (d) => String(d.charCodeAt(0) % 16))
		.replace(/[٬,]/g, "");
}

export function warehouseMessage(error: unknown) {
	const e = error as {
		message?: string;
		errors?: string[];
		statusCode?: number;
	};
	if (e?.statusCode === 403) return "دسترسی لازم برای این عملیات را ندارید.";
	const msg = (Array.isArray(e?.errors) && e.errors.join(" ")) || e?.message;
	return typeof msg === "string" && /[آ-ی]/.test(msg)
		? msg
		: "ثبت تغییرات انجام نشد. اطلاعات ردیف و دسترسی خود را بررسی کنید.";
}

export async function correctMovement(
	productId: string,
	row: {
		direction: "stock" | "transfers";
		id: string;
		version: number;
		remove: boolean;
	},
	changes: Record<string, unknown>,
) {
	const url = "products/" + productId + "/" + row.direction + "/" + row.id;
	return row.remove
		? apiClient.delete({ url, searchParams: { version: row.version } })
		: apiClient.patch({ url, body: { ...changes, version: row.version } });
}
