import apiClient from "../client";

import type { ProductInventoryTypeValue } from "@/products/models/ProductInventoryType";

interface PostNewProductsProps {
	name: string;
	categoryId: string;
	alertThreshold?: number;
	inventoryType?: ProductInventoryTypeValue;
	endIndex?: number;
	startIndex?: number;
	initialQuantity?: number;
	unit?: string;
}

export default async function PostNewProducts({
	name,
	categoryId,
	endIndex,
	startIndex,
	alertThreshold,
	inventoryType,
	initialQuantity,
	unit,
}: PostNewProductsProps) {
	let response;
	let link = `products/`;

	const body: Record<string, unknown> = {
		name,
		categoryId,
		alertThreshold: alertThreshold || 0,
	};
	if (inventoryType) {
		body.inventoryType = inventoryType;
	}
	if (inventoryType === "quantity") {
		body.initialQuantity = initialQuantity;
		if (unit) {
			body.unit = unit;
		}
	} else {
		body.endIndex = endIndex;
		body.startIndex = startIndex;
	}

	response = await apiClient.post({
		url: link,
		body,
	});

	return response;
}
