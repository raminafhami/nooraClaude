import apiClient from "../client";

interface PostNewProductsTransferProps {
	id: string;
	branchId?: string;
	userId?: string;
	qty: number;
	description?: string;
}

export default async function PostNewProductsTransfer({
	id,
	branchId,
	userId,
	qty,
	description,
}: PostNewProductsTransferProps) {
	let response;
	let link = `products/${id}/transfer/batch`;

	response = await apiClient.post({
		url: link,
		body: {
			branchId,
			userId,
			qty,
			description: description?.trim() || undefined,
		},
	});

	return response;
}
