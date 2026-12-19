import apiClient from "@/api/client";

import { DispatcherCategory } from "../models/DispatcherCategory";

type GetDispatcherCategoryByCodeReturn = {
	categories: (Pick<
		DispatcherCategory,
		"type" | "domainCode" | "inspectionDomain"
	> & { activeForCompany: boolean })[];
	existInYourDomainCode: boolean;
};

const inFlight = new Map<string, Promise<GetDispatcherCategoryByCodeReturn>>();

function getDispatcherCategoryByCode(
	code: string,
): Promise<GetDispatcherCategoryByCodeReturn> {
	const pending = inFlight.get(code);
	if (pending) return pending;

	const request = apiClient.get<GetDispatcherCategoryByCodeReturn>({
		url: `dispatcher-category/code/${code}`,
	}).then(({ result }) => result).finally(() => inFlight.delete(code));

	inFlight.set(code, request);
	return request;
}

export type { GetDispatcherCategoryByCodeReturn };
export { getDispatcherCategoryByCode };
