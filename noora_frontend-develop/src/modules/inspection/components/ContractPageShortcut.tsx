"use client";

import { DynamicLink } from "@/components/ui/dynamic-link";
import { getDynamicUrl } from "@/utils/url/getDynamicUrl";

export function ContractPageShortcut({
	contractId,
}: {
	contractId?: string | null;
}) {
	if (!contractId) return null;

	return (
		<DynamicLink
			className="ms-3 inline-flex items-center rounded-lg border border-gray-200 bg-white px-3 py-1 text-sm text-black transition hover:bg-gray-100 focus:bg-gray-100"
			href={getDynamicUrl(`/dashboard/inspection/contract/${contractId}`)}
		>
			صفحه قرارداد
		</DynamicLink>
	);
}
