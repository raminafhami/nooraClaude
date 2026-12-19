import { SelectItemType } from "@/types/SelectItem";
import { getObjectEntries } from "@/utils/object/getObjectEntries";
import { ObjectType } from "@/utils/object/ObjectType";

enum Currency {
	Rial = "rial",
	Dollar = "dollar",
	Euro = "euro",
	Yuan = "yuan",
	Dirham = "dirham",
	Pound = "pound",
	Lira = "lira",
	Yen = "yen",
	Rupee = "rupee",
	Ruble = "ruble",
}

const currency: ObjectType<Currency, { title: string; code?: string }> = {
	[Currency.Rial]: { title: "ریال" },
	[Currency.Dirham]: { title: "درهم", code: "137205" },
	[Currency.Pound]: { title: "پوند", code: "137206" },
	[Currency.Lira]: { title: "لیر", code: "137224" },
	[Currency.Yen]: { title: "ین", code: "137209" },
	[Currency.Rupee]: { title: "روپیه", code: "137227" },
	[Currency.Ruble]: { title: "روبل", code: "137213" },
	[Currency.Dollar]: {
		title: "دلار",
		// code: "137203",
		code: "137235",
	},
	[Currency.Euro]: {
		title: "یورو",
		// code: "137204",
		code: "137241",
	},
	[Currency.Yuan]: {
		title: "یوان",
		// code: "137221",
		// code: "816445",
	},
};

const currencyOptions: SelectItemType[] = getObjectEntries(currency).map(
	([key, { title }]) => ({ value: key, label: title }),
);

function getCurrencyLabel(value: unknown): string {
	return typeof value === "string" ? currency[value as Currency]?.title ?? value : "";
}

export { Currency, currency, currencyOptions, getCurrencyLabel };
