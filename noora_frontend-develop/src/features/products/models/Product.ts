import { ProductCategory } from "./ProductCategory";
import type { ProductInventoryTypeValue } from "./ProductInventoryType";

type Product = {
	id: string;
	name: string;
	category: ProductCategory;
	stockQuantity: number;
	alertThreshold?: number | null;
	inventoryType?: ProductInventoryTypeValue;
	unit?: string | null;
};

export type { Product };
