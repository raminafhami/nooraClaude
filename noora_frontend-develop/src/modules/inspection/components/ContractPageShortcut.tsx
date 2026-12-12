"use client";

import { DynamicLink } from "@/components/ui/dynamic-link";

/**
 * Intended URL shape (DynamicLink adds cache-bust `?t=`):
 * `/dashboard/inspection/contract/<ContractNumber mongo id>`
 *
 * Do NOT wrap with getDynamicUrl here — DynamicLink already does that.
 * Passing an absolute URL makes DynamicLink treat it as relative and break navigation.
 */
export function ContractPageShortcut({
	contractId,
}: {
	contractId?: string | null;
}) {
	const id =
		typeof contractId === "string"
			? contractId.trim()
			: contractId != null
				? String(contractId).trim()
				: "";
	if (!id || id === "undefined" || id === "null") return null;

	return (
		<DynamicLink
			className="ms-3 inline-flex items-center rounded-lg border border-gray-200 bg-white px-3 py-1 text-sm text-black transition hover:bg-gray-100 focus:bg-gray-100"
			href={`/dashboard/inspection/contract/${id}`}
		>
			صفحه قرارداد
		</DynamicLink>
	);
}
