/**
 * Process keys that may still be started from the general workspace
 * ("درخواست جدید") without an inspection contract page context.
 * All other startable processes must begin from a contract page.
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
]);

export function isContractOptionalProcess(key: string | null | undefined) {
	return !!key && CONTRACT_OPTIONAL_PROCESS_KEYS.has(key);
}
