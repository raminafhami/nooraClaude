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

/**
 * Resolve IC GoodsField from HS tariff codes via dispatcher-category lookup.
 * Prefers company-domain categories (`activeForCompany`), then any category
 * whose `inspectionDomain` matches a known goods-inspection field title.
 */
async function resolveGoodsFieldFromTariffCodes(
	value?: string | null,
): Promise<ResolvedGoodsField | null> {
	const codes = splitTariffCodes(value);
	if (!codes.length) return null;

	const lookups = await Promise.all(
		codes.map(async (code) => {
			try {
				return await getDispatcherCategoryByCode(code);
			} catch {
				return null;
			}
		}),
	);

	const preferredDomains: string[] = [];
	const fallbackDomains: string[] = [];

	for (const lookup of lookups) {
		if (!lookup) continue;
		for (const category of lookup.categories) {
			const domain = category.inspectionDomain?.trim();
			if (!domain) continue;
			if (category.activeForCompany) {
				preferredDomains.push(domain);
			} else {
				fallbackDomains.push(domain);
			}
		}
	}

	for (const domain of [...preferredDomains, ...fallbackDomains]) {
		const matched = matchGoodsFieldId(domain);
		if (matched) return matched;
	}

	// No static GoodsField match — still surface the domain text for display.
	const firstDomain = preferredDomains[0] || fallbackDomains[0];
	if (firstDomain) {
		return {
			id: "",
			title: firstDomain,
			inspectionDomain: firstDomain,
		};
	}

	return null;
}

export { resolveGoodsFieldFromTariffCodes };
