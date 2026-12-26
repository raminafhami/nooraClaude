// Multiply decimal strings in millionths and round once to the nearest rial.
export function receiptRials(amount: unknown, rate: unknown): string {
  function millionths(input: unknown) {
    const text = String(input ?? "")
      .trim()
      .replace(/[۰-۹٠-٩]/g, (c) => String(c.charCodeAt(0) % 16))
      .replace("٫", ".");
    if (!/^\d{1,16}(?:\.\d{1,6})?$/.test(text)) return BigInt(0);
    const [integer, fraction = ""] = text.split(".");
    return BigInt(integer + fraction.padEnd(6, "0"));
  }
  const divisor = BigInt("1000000000000");
  const result = (millionths(amount) * millionths(rate) + divisor / BigInt(2)) / divisor;
  return result > 0 && result <= Number.MAX_SAFE_INTEGER ? String(result) : "";
}
