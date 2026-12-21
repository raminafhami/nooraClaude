import { toFarsiNum } from "./toFarsiNum";

/** The inspection templates already include the branch label. Keep stored values intact. */
export function formatBankBranch(value?: string | number | null): string {
	const name = String(value ?? "")
		.replace(/^[\s\u200c]*(?:شعب[هة](?:[\s\u200c:：-]+|$))+/u, "")
		.trim();
	return toFarsiNum(name) ?? "";
}
