import apiClient from "../client";

interface GetProductHistoryByProductAssigneeProps {
	productId: string;
	assigneeId: string;
}

export interface ProductHistoryByAssigneeResult {
	result: {
		unUsedCodes: number[];
		productName: string;
		productId: string;
	};
}

export default async function GetProductHistoryByProductAssignee({
	productId,
	assigneeId,
}: GetProductHistoryByProductAssigneeProps) {
	const response = await apiClient.get({
		url: `products/history/list-product/${productId}/${assigneeId}`,
	});

	return (response as ProductHistoryByAssigneeResult).result;
}
