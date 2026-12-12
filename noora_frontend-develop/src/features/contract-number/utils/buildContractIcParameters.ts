import { parseBuyer } from "@/buyers/utils/parseBuyer";
import { ContractNumber } from "@/contract-number/models/ContractNumber";
import { pickContractProforma } from "@/contract-number/utils/pickContractProforma";
import { parseUserLookup } from "@/identity/users/utils/parseUserLookup";
import { asNavigationProp } from "@/utils/asNavigationProp";
import { ObjectType } from "@/utils/object/ObjectType";

/**
 * Build IC process start parameters from a contract, matching InstanceCreateWidget.
 */
function buildContractIcParameters(
	contract: ContractNumber,
	options?: { branchId?: string | null },
): ObjectType {
	const parameters: ObjectType = {};
	const buyer = asNavigationProp(contract.buyerId);
	const customer = asNavigationProp(contract.customerId);
	const inspection = contract.inspection;
	const proformaFields = pickContractProforma(contract);

	if (buyer) {
		const parsedBuyer = parseBuyer(buyer);
		parameters.Buyer = parsedBuyer;
		if (parsedBuyer.nameEn) {
			parameters.BuyerNameEn = parsedBuyer.nameEn;
		}
	}
	if (customer) {
		parameters.Assignees = { customer: parseUserLookup(customer) };
	}
	Object.assign(parameters, proformaFields);

	if (options?.branchId) {
		parameters.BranchId = options.branchId;
	} else if (contract.branchId) {
		parameters.BranchId =
			typeof contract.branchId === "string"
				? contract.branchId
				: contract.branchId.id;
	}

	if (inspection) {
		const matchingServices = inspection.services?.filter(
			(service) => service.type === "ic",
		);
		if (matchingServices?.length === 1) {
			parameters.CaseType = matchingServices[0].requestType;
			parameters.InspectionMethod = matchingServices[0].method;
		}
		if (inspection.registrationOrderNo) {
			parameters.RegistrationOrderNo = inspection.registrationOrderNo;
		}
		if (inspection.destinationCustoms) {
			parameters.CustomName = inspection.destinationCustoms;
		}
		if (inspection.goods?.length) {
			parameters.GoodsDescriptions = inspection.goods.join(",");
		}
		if (inspection.tariffCodes?.length) {
			parameters.GoodsCustomTariffNos = inspection.tariffCodes.join(",");
		}
	}

	if (!parameters.CaseType) {
		parameters.CaseType = "official";
	}

	// Marks this IC start as a contract-letter draft until hold/resume.
	parameters.FromContractLetters = true;

	return parameters;
}

export { buildContractIcParameters };
