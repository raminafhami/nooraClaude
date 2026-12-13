/**
 * Warehouse product names used by Qazvin sampling selects.
 * History rows have no form/seal `type` field — only `productId` + `userId`.
 * SealType `label`/`strap` is a form value mapped to these names.
 */

export const FORM_PRODUCT_NAME = "فرم نمونه برداری";

export const SEAL_PRODUCT_BY_TYPE: Record<string, string> = {
	label: "پلمپ برچسبی",
	strap: "پلمپ تسمه ای",
};

/** Live catalog may use ZWNJ (نیم‌فاصله) instead of a space. */
export const WAREHOUSE_PRODUCT_ALIASES: Record<string, string[]> = {
	[FORM_PRODUCT_NAME]: ["فرم نمونه برداری", "فرم نمونه‌برداری"],
	"پلمپ برچسبی": ["پلمپ برچسبی"],
	"پلمپ تسمه ای": ["پلمپ تسمه ای", "پلمپ تسمه‌ای"],
};

export function qazvinWarehouseLookupNames(): string[] {
	const canonical = [FORM_PRODUCT_NAME, ...Object.values(SEAL_PRODUCT_BY_TYPE)];
	return [...new Set(canonical.flatMap((name) => WAREHOUSE_PRODUCT_ALIASES[name] || [name]))];
}

/** One GET /products filter: exact aliases + stems (space vs ZWNJ). */
export function qazvinWarehouseProductsFilter(): Record<string, unknown> {
	return {
		$or: [
			{ name: { $in: qazvinWarehouseLookupNames() } },
			{ name: { $regex: "فرم نمونه" } },
			{ name: { $regex: "پلمپ برچسب" } },
			{ name: { $regex: "پلمپ تسمه" } },
		],
	};
}

export function normalizeWarehouseProductName(name: string): string {
	return String(name || "")
		.replace(/\u200c/g, " ")
		.replace(/ي/g, "ی")
		.replace(/ك/g, "ک")
		.replace(/\s+/g, " ")
		.trim();
}

export function warehouseProductNameMatches(
	rowName: string | undefined,
	canonical: string,
): boolean {
	const row = normalizeWarehouseProductName(rowName || "");
	if (!row) return false;
	const aliases = WAREHOUSE_PRODUCT_ALIASES[canonical] || [canonical];
	const wanted = new Set(
		[canonical, ...aliases].map((name) => normalizeWarehouseProductName(name)),
	);
	return wanted.has(row);
}
