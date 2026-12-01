import moment from "moment-jalaali";

import { ContractNumber } from "../models/ContractNumber";

/**
 * Map contract proforma number/date into process parameters expected by
 * inspection forms (IC/COI/LC use gregorian DateInput for ProformaDate).
 */
function pickContractProforma(contract: ContractNumber): {
	ProformaNo?: string;
	ProformaDate?: string;
} {
	const inspection = contract.inspection;
	const fromProforma = contract.proforma?.trim();
	const fromReference =
		inspection?.referenceType === "proforma"
			? inspection.referenceNo?.trim()
			: undefined;
	const ProformaNo = fromProforma || fromReference || undefined;
	const ProformaDate = toProcessProformaDate(inspection?.proformaDate);
	return {
		...(ProformaNo ? { ProformaNo } : {}),
		...(ProformaDate ? { ProformaDate } : {}),
	};
}

function toProcessProformaDate(value?: string | null): string | undefined {
	const raw = value?.trim();
	if (!raw) return undefined;
	// Already gregorian (year 1700–2099)
	if (/^(1[7-9]\d{2}|20\d{2})([/-])/.test(raw)) {
		return raw.replace(/-/g, "/");
	}
	const jalali = moment(raw, ["jYYYY/jMM/jDD", "jYYYY-jMM-jDD"], true);
	if (jalali.isValid()) {
		return jalali.format("YYYY/MM/DD");
	}
	return raw;
}

export { pickContractProforma, toProcessProformaDate };
