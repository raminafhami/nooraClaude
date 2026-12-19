import getGoodsInspectionFields from "@/inspection/goodsInspectionFields/services/getGoodsInspectionFields";
import { splitTariffCodes } from "../components/TariffCodeField";
import { getDispatcherCategoryByCode } from "../services/getDispatcherCategoryByCode";

export type ResolvedGoodsField = {
	id: string;
	title: string;
	inspectionDomain: string;
};

function normalizeLabel(value: string): string {
	return value
		.replace(/\u200c/g, "")
		.replace(/\s+/g, " ")
		.trim()
		.toLowerCase();
}

function matchGoodsFieldId(inspectionDomain: string): ResolvedGoodsField | null {
	const needle = normalizeLabel(inspectionDomain);
	if (!needle) return null;

	const fields = getGoodsInspectionFields();
	const exact = fields.find((field) => normalizeLabel(field.title) === needle);
	if (exact) {
		return {
			id: exact.id,
			title: exact.title,
			inspectionDomain,
		};
	}

	const includes = fields.find(
		(field) =>
			normalizeLabel(field.title).includes(needle) ||
			needle.includes(normalizeLabel(field.title)),
	);
	if (includes) {
		return {
			id: includes.id,
			title: includes.title,
			inspectionDomain,
		};
	}

	return null;
}

/** Derive every distinct company group, in tariff order. */
async function resolveGoodsFieldFromTariffCodes(
	value?: string | null,
): Promise<ResolvedGoodsField[]> {
	const codes = splitTariffCodes(value);
	const lookups = await Promise.all(codes.map(getDispatcherCategoryByCode));
	const groups = new Map<string, ResolvedGoodsField>();
	for (const { categories } of lookups) {
		for (const category of categories) {
			const domain = category.inspectionDomain?.trim();
			if (!category.activeForCompany || !domain) continue;
			if (!groups.has(category.domainCode)) {
				groups.set(category.domainCode, matchGoodsFieldId(domain) ?? {
					id: "",
					title: domain,
					inspectionDomain: domain,
				});
			}
		}
	}
	return [...groups.values()];
}

export { resolveGoodsFieldFromTariffCodes };
