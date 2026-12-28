import { ProductCategory } from "./ProductCategory";

type Product = {
	id: string;
	name: string;
	operationalKey?: string;
	category: ProductCategory;
	stockQuantity: number;
	inventoryVersion?: number;
	alertThreshold?: number | null;
};

export type { Product };

export function productRemoval(product: Product | undefined, groups: string[]) {
	const archive =
		Boolean(product?.operationalKey) ||
		product?.category?.key === "operational-inspection" ||
		product?.category?.name === "بازرسی عملیاتی";
	const canRemove =
		!archive || groups.some((role) => role === "super-admin" || role === "ceo");
	return { archive, canRemove };
}
