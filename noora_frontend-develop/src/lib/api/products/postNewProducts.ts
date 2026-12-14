import apiClient from "../client";

interface PostNewProductsProps {
	name: string;
	categoryId: string;
	operationalKey?: string;
	alertThreshold?: number;
	/** false = quantity-only initial stock. Default true. */
	useCounter?: boolean;
	startIndex?: number;
	endIndex?: number;
	quantity?: number;
	unit?: string;
}

export default async function PostNewProducts({
	name,
	categoryId,
	operationalKey,
	alertThreshold,
	useCounter,
	endIndex,
	startIndex,
	quantity,
	unit,
}: PostNewProductsProps) {
	const link = `products/`;
	const body: Record<string, unknown> = {
		name,
		categoryId,
		operationalKey,
		alertThreshold: alertThreshold || 0,
	};

	if (useCounter === false) {
		body.useCounter = false;
		body.quantity = quantity;
		if (unit?.trim()) body.unit = unit.trim();
	} else {
		if (useCounter === true) body.useCounter = true;
		if (startIndex != null) body.startIndex = startIndex;
		if (endIndex != null) body.endIndex = endIndex;
		if (quantity != null) body.quantity = quantity;
	}

	return apiClient.post({
		url: link,
		body,
	});
}
