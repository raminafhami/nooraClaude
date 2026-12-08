import apiClient from "../client";

interface PutNewProductsProps {
	name: string;
	categoryId: string;
	counter?: number;
	id: string;
	alertThreshold?: number;
	unit?: string;
}

export default async function PutNewProducts({
	name,
	categoryId,
	counter,
	id,
	alertThreshold,
	unit,
}: PutNewProductsProps) {
	let response;
	let link = `products/${id}`;

	response = await apiClient.put({
		url: link,
		body: {
			name,
			categoryId,
			counter,
			alertThreshold: alertThreshold || null,
			unit: unit || undefined,
		},
	});

	return response;
}
