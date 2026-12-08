const ProductInventoryType = {
	SERIALIZED: "serialized",
	QUANTITY: "quantity",
} as const;

type ProductInventoryType =
	(typeof ProductInventoryType)[keyof typeof ProductInventoryType];

const PRODUCT_UNITS = [
	{ value: "عدد", label: "عدد" },
	{ value: "کیلوگرم", label: "کیلوگرم" },
	{ value: "گرم", label: "گرم" },
	{ value: "لیتر", label: "لیتر" },
	{ value: "متر", label: "متر" },
	{ value: "بسته", label: "بسته" },
	{ value: "جعبه", label: "جعبه" },
] as const;

export { PRODUCT_UNITS, ProductInventoryType };
export type { ProductInventoryType as ProductInventoryTypeValue };