import apiClient from "../client";

export interface SamplingStock {
	productId: string;
	productName: string;
	key: string;
	unUsedCodes: number[];
}

export default async function getSamplingInventory(
	samplerId?: string,
): Promise<SamplingStock[]> {
	if (!samplerId) return [];
	const response = await apiClient.get<SamplingStock[]>({
		url: `products/sampling-available/${encodeURIComponent(samplerId)}`,
	});
	return response.result ?? [];
}
