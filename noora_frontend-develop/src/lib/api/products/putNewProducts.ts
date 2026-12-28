import apiClient from "../client";

interface PutNewProductsProps {
	availableQuantity?: number;
	adjustStockId?: string;
	inventoryVersion?: number;
	name: string;
	categoryId: string;
	operationalKey?: string;
	counter?: number;
	id: string;
	alertThreshold?: number;
}

export default async function PutNewProducts({
	availableQuantity,
	adjustStockId,
	inventoryVersion,
	name,
	categoryId,
	operationalKey,
	counter,
	id,
	alertThreshold,
}: PutNewProductsProps) {
	let response;
	let link = `products/${id}`;

	response = await apiClient.put({
		url: link,
		body: {
			name,
			categoryId,
			operationalKey,
			counter,
			alertThreshold: alertThreshold ?? null,
			availableQuantity,
			adjustStockId,
			inventoryVersion,
		},
	});

	return response;
}
