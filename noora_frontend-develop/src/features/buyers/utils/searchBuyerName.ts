import { ObjectType } from "@/utils/object/ObjectType";

const buyerSearchSeparators = "[\\s\u00A0\u1680\u2000-\u200F\u2028-\u202F\u205F\u2060-\u206F\u3000\uFEFF]";

function normalizeBuyerSearch(value: string) {
	return value
		.normalize("NFC")
		.replace(/ك/g, "ک")
		.replace(/[يى]/g, "ی")
		.replace(new RegExp(buyerSearchSeparators, "gu"), "")
		.toLowerCase();
}

function escapeBuyerSearchText(value: string) {
	return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesBuyerName(value: string, ...names: (string | null | undefined)[]) {
	const query = normalizeBuyerSearch(value);
	return names.some((name) => normalizeBuyerSearch(name ?? "").includes(query));
}

function searchBuyerName(value: string): ObjectType<"$or"> {
	const pattern = Array.from(normalizeBuyerSearch(value), (char) => {
		if (char === "ک") return "[کك]";
		if (char === "ی") return "[یيى]";
		return escapeBuyerSearchText(char);
	}).join(buyerSearchSeparators + "*");

	return {
		$or: [
			{ name: { $regex: pattern, $options: "i" } },
			{ "metadata.nameEn": { $regex: pattern, $options: "i" } },
		],
	};
}

export { escapeBuyerSearchText, matchesBuyerName, searchBuyerName };
