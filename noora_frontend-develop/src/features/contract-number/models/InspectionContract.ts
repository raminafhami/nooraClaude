export type InspectionService = {
	id: string;
	type: string;
	method: string;
	requestType: string;
	amount: string;
	currency: string;
	loadingDays: number;
	psiDays: number;
	payer: string;
};

export type InspectionContract = {
	type: string;
	referenceNo: string;
	referenceType: string;
	importerName?: string;
	riskLevel?: string;
	customsDeclarationNo: string;
	registrationOrderNo: string;
	proformaDate: string;
	destinationCustoms: string;
	inspectionCity: string;
	goods: string[];
	tariffCodes: string[];
	proformaAmount: string;
	proformaCurrency: string;
	services?: InspectionService[];
	scope?: string[];
};
