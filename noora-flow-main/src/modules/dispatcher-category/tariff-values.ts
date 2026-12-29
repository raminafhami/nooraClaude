export const TARIFF_CODE_PATTERN = /^\d{8}$/;
export const tariffFields = ['CustomsTariffNos', 'GoodsCustomTariffNos', 'CustomTariffNo', 'CustomsTariffNo', 'tariffCodes', 'customTariffNoOrHsCode'] as const;

export function readTariffCodes(data: unknown): string[] {
  if (!data || typeof data !== 'object') return [];
  const record = data as Record<string, unknown>;
  const values = tariffFields.flatMap((field) => {
    const value = record[field];
    return (Array.isArray(value) ? value : [value]).flatMap((code) =>
      code == null ? [] : String(code).split(/[\s,،;؛|]+/u),
    );
  });
  const items = [record.Goods, record.ProductsData].flatMap((value) =>
    Array.isArray(value) ? value.flatMap(readTariffCodes) : [],
  );
  return [...new Set([...values, ...items].filter(Boolean).map((code) =>
    code.replace(/[۰-۹٠-٩]/g, (digit) =>
      String(digit.charCodeAt(0) % 16),
    ),
  ))];
}

export function isTariffDocument(template: string): boolean {
  return template === "contract.html" || /^inspection\/(?:sampling\/.+\/report\w*|[^/]+\/(?:certificate\w*|bankletter\w*|[ms]dletter|report))\.html$/i.test(template);
}
