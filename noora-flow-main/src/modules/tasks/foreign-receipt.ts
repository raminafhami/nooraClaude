import { BadRequestException } from '@nestjs/common';
import { currencies } from 'src/common/const/enums';

const receiptFields = ['PaymentCurrency', 'ForeignAmount', 'ExchangeRate'];

// Multiply decimal strings in millionths and round once to the nearest rial.
export function receiptRials(amount: unknown, rate: unknown): string {
  function millionths(input: unknown) {
    const text = String(input ?? '')
      .trim()
      .replace(/[۰-۹٠-٩]/g, (c) => String(c.charCodeAt(0) % 16))
      .replace('٫', '.');
    if (!/^\d{1,16}(?:\.\d{1,6})?$/.test(text)) return BigInt(0);
    const [integer, fraction = ''] = text.split('.');
    return BigInt(integer + fraction.padEnd(6, '0'));
  }
  const divisor = BigInt('1000000000000');
  const result = (millionths(amount) * millionths(rate) + divisor / BigInt(2)) / divisor;
  return result > 0 && result <= Number.MAX_SAFE_INTEGER ? String(result) : '';
}

export function validateForeignReceipt(data: Record<string, any>) {
  if (
    data.PaymentFormStatus === 'cancel' ||
    data.ActionName === 'invoice' ||
    data.PaymentType !== 'foreign-account'
  )
    return;
  if (
    !Object.values(currencies).includes(data.PaymentCurrency) ||
    data.PaymentCurrency === currencies.Rial
  )
    throw new BadRequestException('نوع ارز را انتخاب کنید.');
  const rials = receiptRials(data.ForeignAmount, data.ExchangeRate);
  if (!rials || rials !== String(data.PaymentAmount))
    throw new BadRequestException('مبلغ ارزی، نرخ تبدیل و معادل ریالی را بررسی کنید.');
  const cases = data.CaseItems;
  if (
    !Array.isArray(cases) ||
    !cases.length ||
    cases.some((item) => !/^[1-9]\d*$/.test(String(item?.paymentAmount))) ||
    cases.reduce((sum, item) => sum + Number(item.paymentAmount), 0) !== Number(rials)
  )
    throw new BadRequestException(
      'جمع مبالغ پرونده‌ها باید با معادل ریالی پرداخت برابر باشد.',
    );
}

// Existing workflow definitions predate these parameters. Include them in the
// task snapshot on draft save, first assignment, and return from accounting.
export function includeReceiptFields(
  instance: { processDefinitionKey: string; parameters?: Record<string, any> },
  data: Array<{ key: string; value?: unknown }>,
) {
  if (instance.processDefinitionKey !== 'Inspection_Payment_ReceiptRecord') return;
  for (const key of receiptFields) {
    const value = instance.parameters?.[key];
    if (value != null && !data.some((field) => field.key === key)) {
      data.push({ key, value });
    }
  }
}
