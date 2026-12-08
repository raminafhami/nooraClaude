import apiClient from "../client";

interface PostNewProductsTransferProps {
	id: string;
	branchId?: string;
	userId?: string;
	qty: number;
	description?: string;
	/** false = deduct from quantity-only lots. Default true. */
	useCounter?: boolean;
	unit?: string;
}

export default async function PostNewProductsTransfer({
	id,
	branchId,
	userId,
	qty,
	description,
	useCounter,
	unit,
}: PostNewProductsTransferProps) {
	const link = `products/${id}/transfer/batch`;

	return apiClient.post({
		url: link,
		body: {
			branchId,
			userId,
			qty,
			description: description?.trim() || undefined,
			useCounter,
			unit: unit?.trim() || undefined,
		},
	});
}
