import { BadRequestException, ConflictException } from '@nestjs/common';
import { ClientSession, Connection, Types } from 'mongoose';
import { IncomeStatuses, InvoicePaymentStatuses, InvoiceTypes } from 'src/common/const/enums';
import { InspectionCostCaseStatus } from '../inspection-costs/schemas/inspection-cost.schema';

export function rials(value: unknown, allowZero = false): number {
  const text = String(value ?? '').trim();
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(Number(text)) || (!allowZero && !Number(text))) {
    throw new BadRequestException('مبلغ ریالی نامعتبر است.');
  }
  return Number(text);
}

// Spread invoice-level adjustments over the original lines in invoice order.
// Cumulative rounding preserves the exact grand total, including the last rial.
export function invoiceLines(invoice: any, incomes: any[]) {
  const rows = invoice.items.map((key) => incomes.find((row) => String(row._id) === String(key)));
  if (!rows.length || rows.some((row) => !row || row.isDeleted || row.status === IncomeStatuses.Canceled))
    throw new ConflictException('ردیف درآمد فاکتور معتبر نیست.');
  const amounts: number[] = rows.map(
    (row) =>
      rials(row.total, true) + (invoice.type === InvoiceTypes.Official ? rials(row.tax ?? 0, true) : 0),
  );
  const sum = rials(amounts.reduce((a, b) => a + b, 0));
  const total = rials(sum + rials(invoice.additionalFee ?? 0, true) - rials(invoice.discount ?? 0, true));
  let base = 0,
    allocated = 0;
  const lines = rows.map((row, i) => {
    base += amounts[i];
    const end = Number((BigInt(base) * BigInt(total)) / BigInt(sum));
    const due = end - allocated;
    allocated = end;
    const paid = row.status === IncomeStatuses.Paid ? due : rials(row.receivedRials ?? 0, true);
    if (paid > due) throw new ConflictException('مبلغ درآمد پس از وصول تغییر کرده است.');
    return { row, due, paid };
  });
  return { lines, total };
}

export async function updateCaseBalance(
  connection: Connection,
  session: ClientSession,
  instance: any,
  balance: number,
  extra: Record<string, unknown> = {},
) {
  const _id = instance._id as Types.ObjectId;
  const db = connection.db;
  const status = balance ? InvoicePaymentStatuses.PARTIALLY_PAID : InvoicePaymentStatuses.PAID;
  const result = await db.collection('processinstances').updateOne(
    { _id },
    {
      $set: {
        'parameters.InvoicePaymentStatus': status,
        'parameters.InvoiceRemaining': String(balance),
        ...extra,
        updatedAt: new Date(),
      },
    },
    { session },
  );
  if (!result.matchedCount) throw new ConflictException('پرونده پیدا نشد.');
  await db.collection('inspectioncosts').updateMany(
    { caseId: _id },
    {
      $set: {
        caseStatus: balance ? InspectionCostCaseStatus.PARTIALLY_PAID : InspectionCostCaseStatus.PAID,
        updatedAt: new Date(),
      },
    },
    { session },
  );

  // Debts represent credit exposure (usually net of VAT). Retain the original
  // principal for audit and apply the same unpaid share to each liable party.
  const debts = db.collection('debts');
  for (const debt of await debts.find({ instanceId: _id, isPaid: false }, { session }).toArray()) {
    const principal = rials(debt.originalAmount ?? debt.amount, true);
    const total = rials(instance.parameters.InvoiceTotal);
    const amount = balance
      ? Number((BigInt(principal) * BigInt(balance) + BigInt(total - 1)) / BigInt(total))
      : 0;
    await debts.updateOne(
      { _id: debt._id },
      {
        $set: { originalAmount: principal, amount, isPaid: balance === 0 },
      },
      { session },
    );
  }
}
