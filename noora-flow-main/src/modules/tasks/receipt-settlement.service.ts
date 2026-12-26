import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { createHash } from 'crypto';
import { createReadStream } from 'fs';
import { ClientSession, Connection, Types } from 'mongoose';
import {
  IncomeStatuses,
  InvoicePaymentStatuses,
  InvoiceStatuses,
  InvoiceTypes,
} from 'src/common/const/enums';
import { ActiveUserData } from '../iam/authentication/interfaces/active-user-data.interface';
import { invoiceLines, rials, updateCaseBalance } from '../invoice/case-balance';
import { InvoiceService } from '../invoice/invoice.service';
import { validateForeignReceipt } from './foreign-receipt';
import { receiptProcess, releaseReceipt } from './receipt-reservation';

const duplicate = 'این رسید قبلاً ثبت شده یا در انتظار تأیید مالی است.';
const changed = 'وضعیت یا مانده تغییر کرده است. اطلاعات پرونده را دوباره بررسی کنید.';

type CaseItem = {
  instanceId: string;
  caseNo: string;
  paymentAmount: string;
  paymentStatus: string;
  invoiceRemaining: string;
  internalInvoiceNo?: string;
};

function normalized(input: unknown) {
  return String(input ?? '')
    .trim()
    .replace(/[۰-۹٠-٩]/g, (c) => String(c.charCodeAt(0) % 16))
    .replace(/[\s\u200c]/g, '')
    .toLowerCase();
}

function checkReceipt(data: any) {
  validateForeignReceipt(data);
  const items: CaseItem[] = data.CaseItems;
  if (
    !Array.isArray(items) ||
    !items.length ||
    items.some((item) => !/^[a-f0-9]{24}$/i.test(item?.instanceId))
  )
    throw new BadRequestException('پرونده معتبر انتخاب کنید.');
  if (new Set(items.map((item) => item.instanceId.toLowerCase())).size !== items.length)
    throw new BadRequestException('یک پرونده بیش از یک بار در رسید تکرار شده است.');
  if (items.reduce((sum, item) => sum + rials(item.paymentAmount), 0) !== rials(data.PaymentAmount))
    throw new BadRequestException('جمع مبالغ پرونده‌ها باید با مبلغ رسید برابر باشد.');
  if (!data.PaymentDate || !data.PaymentType)
    throw new BadRequestException('تاریخ و نوع پرداخت الزامی است.');
  if (data.PaymentType === 'bank-deposit' && (!normalized(data.BankAccount) || !normalized(data.ReceiptNo)))
    throw new BadRequestException('حساب بانکی و شماره رسید الزامی است.');
  return items;
}

@Injectable()
export class ReceiptSettlementService {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly invoices: InvoiceService,
  ) {}

  handles(instance: any, key: string, parameters: any) {
    if (instance.processDefinitionKey !== receiptProcess) return false;
    if (key === 'PaymentForm') return parameters.ActionName !== 'invoice';
    return key === 'PaymentReview' && this.submitted(instance).ActionName !== 'invoice';
  }

  private submitted(instance: any) {
    return { ...instance.parameters, ...instance.stages.find((s) => s.key === 'PaymentForm')?.parameters };
  }

  // A file can be attached again with a different filename or a different case number.
  private async references(id: Types.ObjectId, data: any) {
    const files = await this.connection.db
      .collection('files')
      .find({
        processInstanceId: id,
        fieldNames: 'receipt',
      })
      .toArray();
    if (!files.length) throw new BadRequestException('رسید پرداختی بارگذاری نشده است.');
    const keys = new Set<string>();
    for (const file of files) {
      const digest = createHash('sha256');
      try {
        for await (const bytes of createReadStream(file.path)) digest.update(bytes);
      } catch {
        throw new BadRequestException('فایل رسید قابل خواندن نیست. رسید را دوباره بارگذاری کنید.');
      }
      keys.add('file:' + digest.digest('hex'));
    }
    const number = normalized(data.ReceiptNo);
    if (number) {
      const account = data.PaymentType === 'bank-deposit' ? normalized(data.BankAccount) : data.PaymentType;
      keys.add('number:' + JSON.stringify([account, number]));
    }
    return [...keys].sort();
  }

  async complete(
    user: ActiveUserData,
    instance: any,
    task: any,
    values: any,
    save: (session: ClientSession) => Promise<any>,
  ) {
    const reviewing = task.key === 'PaymentReview';
    const data = reviewing ? this.submitted(instance) : values.parameters;
    const decision = reviewing ? values.parameters.PaymentReviewStatus : data.PaymentFormStatus;
    if (!(reviewing ? ['confirm', 'return'] : ['forward', 'cancel']).includes(decision))
      throw new BadRequestException('نتیجه بررسی را مشخص کنید.');
    const release = decision === 'return' || decision === 'cancel';
    const items = release ? [] : checkReceipt(data);
    const id = new Types.ObjectId(String(instance._id));
    const refs = release ? [] : await this.references(id, data);
    if (reviewing) {
      // Only a finance decision is editable here. Keep the approved amounts identical
      // to the submitted form, even when a client replays a stale draft.
      for (const key of [
        'ActionName',
        'CaseItems',
        'PaymentAmount',
        'PaymentCurrency',
        'ForeignAmount',
        'ExchangeRate',
        'PaymentDate',
        'PaymentType',
        'BankAccount',
        'ReceiptNo',
      ]) {
        values.parameters[key] = data[key];
        if (key === 'CaseItems' || key in values['stages.$.parameters'])
          values['stages.$.parameters'][key] = data[key];
      }
    }
    const db = this.connection.db;
    const owner = String(id);
    const claims = db.collection<{ _id: string; owner: string; confirmed: boolean }>('receiptclaims');
    let result: any;
    try {
      await this.connection.transaction(async (session) => {
        if (release) {
          await releaseReceipt(this.connection, owner, session);
        } else {
          // Existing receipts predate the unique claims. Check both receipt workflows
          // so an old deposit cannot be re-entered as a new partial payment.
          if (data.PaymentType === 'bank-deposit') {
            const history = db.collection('processinstances').find(
              {
                _id: { $ne: id },
                processDefinitionKey: { $in: [receiptProcess, 'Financial_Invoice_Payment'] },
                status: { $nin: ['cancelled', 'canceled'] },
                'parameters.BankAccount': data.BankAccount,
                'parameters.PaymentType': 'bank-deposit',
                'parameters.ReceiptNo': { $exists: true },
                $or: [
                  {
                    status: 'completed',
                    'parameters.PaymentFormStatus': { $ne: 'cancel' },
                    'parameters.InformationFormStatus': { $ne: 'cancel' },
                  },
                  { 'parameters.PaymentReviewStatus': 'confirm' },
                  {
                    stages: {
                      $elemMatch: {
                        key: { $in: ['PaymentReview', 'InformationReview'] },
                        status: 'active',
                      },
                    },
                  },
                ],
              },
              { session, projection: { 'parameters.ReceiptNo': 1 } },
            );
            for await (const other of history) {
              if (normalized(other.parameters.ReceiptNo) === normalized(data.ReceiptNo))
                throw new ConflictException(duplicate);
            }
          }
          const prior = await claims.find({ owner }, { session }).toArray();
          if (prior.some((c) => c.confirmed)) throw new ConflictException(duplicate);
          if (
            prior.length &&
            prior
              .map((c) => c._id)
              .sort()
              .join('|') !== refs.join('|')
          )
            throw new ConflictException('مدارک رسید تغییر کرده است. درخواست را برای اصلاح برگردانید.');
          if (!prior.length) {
            // The unique _id is the cross-request lock, including concurrent submissions.
            await claims.insertMany(
              refs.map((_id) => ({ _id, owner, confirmed: reviewing })),
              { session },
            );
          } else if (reviewing) {
            await claims.updateMany({ owner }, { $set: { confirmed: true } }, { session });
          }
          const linked: CaseItem[] = [];
          for (const item of items) {
            const internalInvoiceNo = await this.apply(
              user,
              instance,
              item,
              data.PaymentDate,
              reviewing,
              session,
            );
            linked.push({ ...item, internalInvoiceNo });
          }
          values.parameters.CaseItems = linked;
          values['stages.$.parameters'].CaseItems = linked;
        }
        result = await save(session);
        if (!result) throw new ConflictException('این مرحله قبلاً انجام شده یا تغییر کرده است.');
      });
    } catch (error) {
      if (error.code === 11000) throw new ConflictException(duplicate);
      throw error;
    }
    return result;
  }

  private async apply(
    user: ActiveUserData,
    receipt: any,
    item: CaseItem,
    date: string,
    reviewing: boolean,
    session: ClientSession,
  ) {
    const db = this.connection.db;
    const cases = db.collection('processinstances');
    const caseId = new Types.ObjectId(item.instanceId);
    const record = await cases.findOne({ _id: caseId }, { session });
    if (
      !record ||
      !/^Inspection_Case|Sampling$/.test(record.processDefinitionKey) ||
      String(record.caseNo) !== String(item.caseNo) ||
      ['cancelled', 'canceled'].includes(record.status)
    )
      throw new BadRequestException('پرونده بازرسی یا نمونه‌برداری معتبر نیست.');
    const p = record.parameters;
    const requests = p.InvoicePaymentRequests ?? [];
    const last = requests[requests.length - 1];
    const owner = String(receipt._id);
    const reserved = last?.status === 'pending' && last.instanceId === owner;
    if (
      p.InvoicePaymentStatus === InvoicePaymentStatuses.PAID ||
      requests.some((r) => r.instanceId === owner && r.status === 'confirmed')
    )
      throw new ConflictException('وصول این درخواست قبلاً ثبت شده است.');
    if (reviewing && !reserved) throw new ConflictException(changed);
    if (
      !reserved &&
      (last?.status === 'pending' || p.InvoicePaymentStatus === InvoicePaymentStatuses.PENDING)
    )
      throw new ConflictException('این پرونده در یک درخواست وصول دیگر در حال بررسی است.');
    const total = rials(p.InvoiceTotal);
    const remaining = rials(p.InvoiceRemaining ?? total);
    const amount = rials(item.paymentAmount);
    if (remaining > total || amount > remaining || remaining !== rials(item.invoiceRemaining))
      throw new ConflictException(changed);
    const insurance = item.paymentStatus === 'ias';
    const deduction = insurance ? remaining - amount : 0;
    if (
      insurance &&
      (p.CaseType !== InvoiceTypes.Official ||
        !deduction ||
        deduction > 0.167 * rials(p.InspectionFeeInRial))
    )
      throw new BadRequestException('مبلغ مفاصاحساب بیمه معتبر نیست.');
    const balance = remaining - amount - deduction;
    if (!insurance && item.paymentStatus !== (balance ? 'incomplete' : 'complete'))
      throw new BadRequestException('وضعیت پرداخت با مانده پرونده سازگار نیست.');

    const incomes = db.collection('incomes');
    const invoices = db.collection('invoices');
    const caseLines = await incomes
      .find(
        {
          instanceId: caseId,
          isDeleted: { $ne: true },
          status: { $nin: [IncomeStatuses.Canceled, IncomeStatuses.Paid] },
        },
        { session },
      )
      .toArray();
    const available = await invoices
      .find(
        {
          items: { $in: caseLines.map((row) => row._id) },
          status: {
            $in: [
              InvoiceStatuses.Active,
              InvoiceStatuses.Issued,
              InvoiceStatuses.Partially,
              InvoiceStatuses.Pending,
            ],
          },
        },
        { session },
      )
      .toArray();
    const selected = normalized(item.internalInvoiceNo);
    const matches = selected ? available.filter((v) => String(v.invoiceNo) === selected) : available;
    if (matches.length > 1)
      throw new BadRequestException(
        'چند فاکتور مرتبط پیدا شد. درخواست را با شماره فاکتور داخلی اضافه کنید.',
      );
    const invoice = matches[0];
    if (!invoice)
      throw new BadRequestException(
        'فاکتور قابل وصول برای این پرونده پیدا نشد. ابتدا فاکتور مرتبط را بررسی کنید.',
      );
    if (invoice.status === InvoiceStatuses.Pending || invoice.lock >= Date.now())
      throw new ConflictException('فاکتور در حال رسیدگی در واحد مالی است.');
    const rows = await incomes.find({ _id: { $in: invoice.items } }, { session }).toArray();
    const bill = invoiceLines(invoice, rows);
    const lines = bill.lines.filter((l) => String(l.row.instanceId) === item.instanceId);
    const due = lines.reduce((sum, l) => sum + l.due, 0);
    const previous = lines.reduce((sum, l) => sum + l.paid, 0);
    // A legacy partial receipt updated only the case. Carry its balance forward
    // only when the entire outstanding amount belongs to this single invoice.
    const allLinked = caseLines.every((row) => lines.some((l) => l.row._id.equals(row._id)));
    const legacy = !previous && remaining < total && allLinked && due === total ? total - remaining : 0;
    const credit = amount + deduction + legacy;
    if (
      credit > due - previous ||
      (allLinked && due - previous - legacy !== remaining) ||
      (!balance && !allLinked)
    )
      throw new BadRequestException('مبلغ پرداخت یا مانده پرونده با سهم آن در فاکتور سازگار نیست.');
    if (reserved && last.invoiceId && (last.invoiceId !== String(invoice._id) || last.amount !== amount))
      throw new ConflictException(changed);
    if (!reviewing) {
      if (!reserved) {
        const pending = {
          instanceId: owner,
          caseNo: receipt.caseNo,
          status: 'pending',
          previousStatus: p.InvoicePaymentStatus ?? InvoicePaymentStatuses.UNPAID,
          invoiceId: String(invoice._id),
          invoiceNo: invoice.invoiceNo,
          amount,
        };
        await cases.updateOne(
          { _id: caseId },
          {
            $set: {
              'parameters.InvoicePaymentStatus': InvoicePaymentStatuses.PENDING,
              'parameters.InvoicePaymentRequests': [
                ...requests.filter((r) => r.instanceId !== owner),
                pending,
              ],
            },
          },
          { session },
        );
      }
      return invoice.invoiceNo;
    }
    if (!invoice.issueNo) {
      if (process.env.INVOICE_ISSUANCE_MODE === 'sepidar')
        throw new BadRequestException('لطفاً ابتدا فاکتور را در واحد مالی صادر کنید.');
      await this.invoices.issue(String(invoice._id), user, session);
    }
    // Allocate in stable invoice order. A shared invoice closes only after
    // the other cases' lines have actually been settled.
    let unallocated = credit;
    for (const line of lines) {
      const portion = Math.min(line.due - line.paid, unallocated);
      unallocated -= portion;
      line.paid += portion;
      if (!portion && line.due) continue;
      await incomes.updateOne(
        { _id: line.row._id },
        {
          $set: {
            receivedRials: line.paid,
            remainingRials: line.due - line.paid,
            status: line.paid === line.due ? IncomeStatuses.Paid : IncomeStatuses.Partially,
            updatedAt: new Date(),
            updatedBy: new Types.ObjectId(user.id),
          },
        },
        { session },
      );
    }
    const received = bill.lines.reduce((sum, line) => sum + line.paid, 0);
    await invoices.updateOne(
      { _id: invoice._id },
      {
        $set: {
          receivedRials: received,
          remainingRials: bill.total - received,
          status: received === bill.total ? InvoiceStatuses.Paid : InvoiceStatuses.Partially,
          updatedAt: new Date(),
          updatedBy: new Types.ObjectId(user.id),
        },
      },
      { session },
    );
    const confirmed = {
      ...last,
      status: 'confirmed',
      invoiceId: String(invoice._id),
      invoiceNo: invoice.invoiceNo,
      amount,
      payment: { paymentDate: date, amount, deduction, approvedBy: user.id },
    };
    await updateCaseBalance(this.connection, session, record, balance, {
      'parameters.InvoicePaymentRequests': [...requests.slice(0, -1), confirmed],
    });
    return invoice.invoiceNo;
  }
}
