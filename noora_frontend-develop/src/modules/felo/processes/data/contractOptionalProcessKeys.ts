/**
 * Process keys that may still be started from the general workspace
 * ("درخواست دستی") without an inspection contract page context.
 *
 * Sampling processes are workspace-only (not started from a contract).
 * Other inspection / IC / LC / COI starts stay on the contract page.
 */
export const CONTRACT_OPTIONAL_PROCESS_KEYS = new Set([
	"Secretariat_Letter_Outgoing", // ایجاد نامه صادره
	"SecretariatOutgoingLetter", // نامه صادره (نسخه قدیمی)
	"paymentOrder", // دستور پرداخت
	"Financial_Invoice_Cancellation", // لغو فاکتور
	"Inspection_Payment_ReceiptRecord", // ثبت دریافت هزینه بازرسی
	"DaveTest", // ثبت دریافت هزینه بازرسی (کلید جایگزین)
	"InvoiceIssuance", // صدور فاکتور
	"PersonnelContract", // قرارداد پرسنلی
	// Sampling (all *Sampling keys — also matched by isSamplingProcess)
	"CustomsSampling",
	"ImamSampling",
	"BoushehrSampling",
	"BandarAbbasSampling",
	"QazvinSampling",
	"ProductiveSampling",
]);

export function isSamplingProcess(key: string | null | undefined) {
	return !!key && key.endsWith("Sampling");
}

export function isContractOptionalProcess(key: string | null | undefined) {
	return (
		(!!key && CONTRACT_OPTIONAL_PROCESS_KEYS.has(key)) || isSamplingProcess(key)
	);
}
