import apiClient from "../client";

export default function DeleteProductById({
	id,
	inventoryVersion,
}: {
	id: string;
	inventoryVersion: number;
}) {
	return apiClient.delete({
		url: `products/${id}`,
		searchParams: { version: inventoryVersion },
	});
}
