function normalizedDigits(value: string) {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => String(digit.charCodeAt(0) % 16));
}

function calendarDay(value: string) {
  const match = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:T.*)?$/.exec(
    normalizedDigits(value.trim()),
  );
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
    ? date.getTime()
    : null;
}

export function validateBillDate(bill: string, proforma: string) {
  if (!bill || !proforma) return "تاریخ پروفرما و تاریخ بارنامه الزامی هستند.";
  const b = calendarDay(String(bill)),
    p = calendarDay(String(proforma));
  if (b === null || p === null) return "تاریخ پروفرما یا بارنامه معتبر نیست.";
  return b >= p || "تاریخ بارنامه نباید قبل از تاریخ پروفرما باشد.";
}

export function hasGoodsText(value: unknown) {
  return typeof value === "string" && /[\p{L}\p{N}]/u.test(value);
}

export function positiveQuantity(value: unknown) {
  const text = normalizedDigits(String(value ?? "").trim());
  return /^\d+$/.test(text) && Number.isSafeInteger(Number(text)) && Number(text) > 0;
}

export function hasStandardNumber(value: unknown) {
  if (typeof value !== "string") return false;
  const firstLine = normalizedDigits(value.trim().split(/[\r\n]/)[0]);
  const withoutDates = firstLine.replace(
    /\b(?:\d{4}[/-]\d{1,2}[/-]\d{1,2}|\d{1,2}[/-]\d{1,2}[/-]\d{4})\b/g,
    "",
  );
  return /[1-9]/.test(withoutDates);
}
