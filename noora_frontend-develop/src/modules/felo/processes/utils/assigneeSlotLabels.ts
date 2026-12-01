/** Persian labels for `$[data.Assignees.<slot>.id]` style assignees. */
const ASSIGNEE_SLOT_LABELS: Record<string, string> = {
	accountant: "حسابدار",
	admin: "ادمین",
	ceo: "مدیرعامل",
	coordinator: "هماهنگ‌کننده",
	creator: "ایجادکننده",
	customer: "مشتری",
	Customer: "مشتری",
	expert: "کارشناس",
	financialExpert: "کارشناس مالی",
	hr: "منابع انسانی",
	inspectionCoordinator: "هماهنگ‌کننده بازرسی",
	inspector: "بازرس",
	Manager: "مدیر",
	manager: "مدیر",
	marketer: "بازاریاب",
	personnel: "پرسنل",
	reviewer: "بررسی‌کننده",
	seniorExpert: "کارشناس ارشد",
	technicalExpert: "کارشناس فنی",
	technicalManager: "مدیر فنی",
};

/**
 * Map Assignees slot / expression token → system role `name`s
 * (best-effort; process key narrows IC/COI families).
 */
function roleNamesForAssigneeSlot(
	slot: string,
	processKey: string,
): string[] {
	const s = slot.toLowerCase();
	const key = processKey.toLowerCase();
	const isCoi = key.includes("coi");
	const isIcFamily =
		key.includes("inspection_case_ic") ||
		key.includes("inspection_case_lc") ||
		key.includes("bank");

	switch (s) {
		case "manager":
			if (isCoi) return ["coi-manager"];
			if (isIcFamily || key.includes("ic") || key.includes("lc"))
				return ["ic-manager"];
			return ["ic-manager", "coi-manager"];
		case "technicalexpert":
		case "expert":
		case "seniorexpert":
			if (isCoi) return ["ic-expert"];
			return ["ic-expert"];
		case "technicalmanager":
			return isCoi ? ["coi-manager", "qa-manager"] : ["ic-manager"];
		case "admin":
			return ["coi-admin", "branch-admin"];
		case "coordinator":
		case "inspectioncoordinator":
			return ["coordinator", "inspection-coordinator"];
		case "financialexpert":
		case "finacialexpert":
			return ["financial-expert", "finacial-expert"];
		case "accountant":
			return ["financial-assistant"];
		case "ceo":
			return ["ceo"];
		case "hr":
			return ["hr-manager"];
		case "personnel":
			return ["staff"];
		case "marketer":
			return ["coordinator"];
		default:
			// slot itself may already be a role name
			return slot.includes("-") ? [slot] : [];
	}
}

function labelForAssigneeSlot(slot: string): string {
	return (
		ASSIGNEE_SLOT_LABELS[slot] ||
		ASSIGNEE_SLOT_LABELS[slot.toLowerCase()] ||
		slot
	);
}

export {
	ASSIGNEE_SLOT_LABELS,
	labelForAssigneeSlot,
	roleNamesForAssigneeSlot,
};
