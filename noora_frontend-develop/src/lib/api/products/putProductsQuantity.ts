import apiClient from "../client";

interface PutProductsQuantityProps {
	id: string;
	startIndex?: number;
	endIndex?: number;
	quantity?: number;
}

export default async function PutProductsQuantity({
	startIndex,
	endIndex,
	quantity,
	id,
}: PutProductsQuantityProps) {
	let response;
	let link = `products/${id}/add-stock`;

	const body: Record<string, number> = {};
	if (quantity != null) {
		body.quantity = quantity;
	} else {
		body.startIndex = startIndex as number;
		body.endIndex = endIndex as number;
	}

	response = await apiClient.put({
		url: link,
		body,
	});

	return response;
}
