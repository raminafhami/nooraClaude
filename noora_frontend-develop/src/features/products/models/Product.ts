import { ProductCategory } from "./ProductCategory";

type Product = {
	id: string;
	name: string;
	operationalKey?: string;
	category: ProductCategory;
	stockQuantity: number;
	alertThreshold?: number | null;
};

export type { Product };
