import apiClient from "../client";

interface PutProductsQuantityProps {
	id: string;
	/** Counter mode: starting serial number. */
	startIndex?: number;
	/** Counter mode: ending serial (optional if quantity given). */
	endIndex?: number;
	/** Counter: qty from startIndex; non-counter: lot size. */
	quantity?: number;
	/** false = quantity-only (no serial/counter). Default true. */
	useCounter?: boolean;
	unit?: string;
}

export default async function PutProductsQuantity({
	startIndex,
	endIndex,
	quantity,
	useCounter,
	unit,
	id,
}: PutProductsQuantityProps) {
	const link = `products/${id}/add-stock`;

	const body: Record<string, unknown> = {};
	if (useCounter === false) {
		body.useCounter = false;
		body.quantity = quantity;
		if (unit?.trim()) body.unit = unit.trim();
	} else {
		if (startIndex != null) body.startIndex = startIndex;
		if (endIndex != null) body.endIndex = endIndex;
		if (quantity != null) body.quantity = quantity;
		if (useCounter === true) body.useCounter = true;
	}

	return apiClient.put({
		url: link,
		body,
	});
}
