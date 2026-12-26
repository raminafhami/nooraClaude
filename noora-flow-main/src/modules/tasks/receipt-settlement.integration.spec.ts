import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { Connection, createConnection, Types } from 'mongoose';
import { InvoiceService } from '../invoice/invoice.service';
import { InvoiceRepository } from '../invoice/repository/invoice.repository';
import { InvoiceSchema } from '../invoice/schemas/invoice.schema';
import { IncomeSchema } from '../income/schemas/income.schema';
import { IncomeRepository } from '../income/repository/income.repository';
import { ProcessInstanceSchema } from '../process-instances/schemas/process-instances.schema';
import { ProcessInstanceRepositoryImpl } from '../process-instances/repository/process-instances.repository.impl';
import { ReceiptSettlementService } from './receipt-settlement.service';
import { TasksService } from './tasks.service';
import { Executor } from './providers/executor';

// Set RECEIPT_TEST_PORT to the port of a local Mongo replica set. Each run
// owns a fresh database and never uses the application's connection settings.
const port = process.env.RECEIPT_TEST_PORT;
const integration = port ? describe : describe.skip;
const oid = () => new Types.ObjectId();
const processKey = 'Inspection_Payment_ReceiptRecord';

integration('one approval on MongoDB', () => {
  let db: Connection, directory: string, payments: InvoiceService, tasks: TasksService;
  const collection = (name: string) => db.db.collection<any>(name);
  const read = (name: string, _id: any) => collection(name).findOne({ _id });
  const actor = { id: String(oid()), groups: ['super-admin'] } as any;
  const oldMode = process.env.INVOICE_ISSUANCE_MODE;
  beforeAll(async () => {
    if (!/^\d{1,5}$/.test(port)) throw Error('Invalid local MongoDB port');
    delete process.env.INVOICE_ISSUANCE_MODE;
    directory = mkdtempSync(join(tmpdir(), 'receipt-tests-'));
    db = await createConnection('mongodb://127.0.0.1:' + port + '/test_receipt_' + oid(), {
      serverSelectionTimeoutMS: 5000,
    }).asPromise();
    const instances = new ProcessInstanceRepositoryImpl(db.model('ProcessInstance', ProcessInstanceSchema));
    const invoices = new InvoiceRepository(db.model('Invoice', InvoiceSchema));
    const incomes = new IncomeRepository(db.model('Income', IncomeSchema));
    payments = Object.assign(Object.create(InvoiceService.prototype), {
      invoiceRepository: invoices,
      incomeService: incomes,
    });
    const settlements = new ReceiptSettlementService(db, payments);
    const executor = Object.assign(Object.create(Executor.prototype), {
      logger: { debug: jest.fn() },
      userTaskRepositoryImpl: { updateMany: jest.fn() },
      validateCriteria: () => [true, 'completed'],
      validateParameters: () => [true, '', {}],
      updateFlowFlagStatuses: async (x) => x,
      updateUserTask: jest.fn(),
      iterateNextStages: jest.fn(),
      processInstanceRepositoryImpl: instances,
    });
    tasks = Object.assign(Object.create(TasksService.prototype), {
      logger: { error: jest.fn() },
      execute: executor,
      settlements,
      processInstanceRepositoryImpl: instances,
      appConfigService: {},
      userTaskRepositoryImpl: {
        findOne: async () => ({ processDefinitionKey: processKey, status: 'todo' }),
      },
      processInstanceService: { setTariffGroups: async () => {} },
      samplingInventory: { prepare: () => null },
    });
  }, 20000);

  afterAll(async () => {
    if (oldMode === undefined) delete process.env.INVOICE_ISSUANCE_MODE;
    else process.env.INVOICE_ISSUANCE_MODE = oldMode;
    if (db) {
      if (/^test_receipt_[0-9a-f]{24}$/.test(db.name)) await db.dropDatabase();
      await db.close();
    }
    if (directory) rmSync(directory, { recursive: true, force: true });
  });

  async function fixture(issued = true, processDefinitionKey = 'Inspection_Case_IC') {
    const id = oid(),
      income = oid(),
      invoice = oid(),
      debt = oid(),
      cost = oid();
    const no = String(1000000 + parseInt(String(invoice).slice(-5), 16));
    const caseNo = 'T' + no;
    await collection('processinstances').insertOne({
      _id: id,
      processDefinitionKey,
      caseNo,
      status: 'completed',
      parameters: {
        InvoiceTotal: '1100000',
        InspectionFeeInRial: '1000000',
        InvoicePaymentStatus: 'unpaid',
        CaseType: 'official',
      },
    });
    await collection('incomes').insertOne({
      _id: income,
      instanceId: id,
      total: 1000000,
      tax: 100000,
      status: 'pending',
      isDeleted: false,
    });
    await collection('invoices').insertOne({
      _id: invoice,
      invoiceNo: no,
      items: [income],
      status: issued ? 'issued' : 'active',
      ...(issued ? { issueNo: no } : {}),
      type: 'official',
      additionalFee: 0,
      discount: 0,
    });
    await collection('debts').insertOne({ _id: debt, instanceId: id, amount: 1000000, isPaid: false });
    await collection('inspectioncosts').insertOne({ _id: cost, caseId: id, caseStatus: 'unpaid' });
    return { id, income, invoice, cost, debt, no, caseNo };
  }

  type Case = Awaited<ReturnType<typeof fixture>>;
  const row = (a: Case, amount = 1100000, remaining = 1100000) => ({
    instanceId: String(a.id),
    caseNo: a.caseNo,
    invoiceRemaining: String(remaining),
    paymentAmount: String(amount),
    paymentStatus: amount === remaining ? 'complete' : 'incomplete',
  });
  async function receipt(items: any[], overrides: any = {}, fileContent?: string) {
    const id = oid(),
      formId = oid(),
      reviewId = oid();
    const payment = {
      ActionName: 'receipt',
      PaymentType: 'bank-deposit',
      BankAccount: 'A',
      ReceiptNo: String(id),
      PaymentFormStatus: 'forward',
      PaymentDate: '1405/02/04',
      CaseItems: items,
      PaymentAmount: String(items.reduce((sum, item) => sum + Number(item.paymentAmount), 0)),
      ...overrides,
    };
    const path = join(directory, String(id));
    writeFileSync(path, fileContent || String(id));
    await collection('files').insertOne({ processInstanceId: id, fieldNames: ['receipt'], path });
    const stage = { status: 'active', type: 'activity', subType: 'user-task' };
    await collection('processinstances').insertOne({
      _id: id,
      rootProcessInstanceId: id,
      caseNo: 'PAY-' + id,
      status: 'active',
      parameters: {},
      processDefinitionKey: processKey,
      stages: [
        { ...stage, key: 'PaymentForm', _id: formId },
        { ...stage, key: 'PaymentReview', _id: reviewId },
      ],
    });
    const submit = (key: string, taskId, parameters) =>
      tasks.completeTask(
        actor,
        { processInstanceId: String(id) } as any,
        { status: 'complete', taskKey: key, taskId: String(taskId), parameters } as any,
      );
    return {
      id,
      send: () => submit('PaymentForm', formId, payment),
      review: (decision = 'confirm', changes = {}) =>
        submit('PaymentReview', reviewId, { PaymentReviewStatus: decision, ...changes }),
    };
  }
  async function check(a: Case, balance: number) {
    expect((await read('processinstances', a.id)).parameters).toMatchObject({
      InvoicePaymentStatus: balance ? 'partiallyPaid' : 'paid',
      InvoiceRemaining: String(balance),
    });
    const expected = {
      status: balance ? 'partially' : 'paid',
      receivedRials: 1100000 - balance,
      remainingRials: balance,
    };
    expect(await read('invoices', a.invoice)).toMatchObject(expected);
    expect(await read('incomes', a.income)).toMatchObject(expected);
    expect(await read('debts', a.debt)).toMatchObject({
      amount: Math.ceil((balance * 10) / 11),
      isPaid: !balance,
    });
    expect((await read('inspectioncosts', a.cost)).caseStatus).toBe(balance ? 'partially-paid' : 'paid');
  }
  it('issues an internal proforma and settles an FX receipt only on review', async () => {
    const a = await fixture(false, 'Inspection_Case_Bank_COI');
    const r = await receipt([{ ...row(a), internalInvoiceNo: a.no }], {
      PaymentType: 'foreign-account',
      PaymentCurrency: 'euro',
      ForeignAmount: '2.5',
      ExchangeRate: '440000',
    });
    await r.send();
    expect((await read('processinstances', a.id)).parameters.InvoicePaymentStatus).toBe('pending');
    expect((await read('invoices', a.invoice)).status).toBe('active');
    await r.review();
    await check(a, 0);
    expect(await read('invoices', a.invoice)).toMatchObject({ issueNo: a.no, issuanceSource: 'internal' });
    await expect(r.review()).rejects.toThrow();
    await expect((await receipt([row(a)])).send()).rejects.toThrow();
    await check(a, 0);
  });

  it('retains a partial balance, rejects a replay and settles exactly the remainder', async () => {
    const a = await fixture();
    const first = await receipt([row(a, 440000)], { ReceiptNo: '۱۲۳۴۵' }, 'first receipt');
    await first.send();
    await first.review('confirm', { CaseItems: [row(a)], PaymentAmount: '1100000' });
    await check(a, 660000);
    const second = row(a, 660000, 660000);
    await expect((await receipt([second], { ReceiptNo: '12345' })).send()).rejects.toThrow(/رسید/);
    await expect((await receipt([second], {}, 'first receipt')).send()).rejects.toThrow(/رسید/);
    await expect((await receipt([row(a, 660001, 660000)])).send()).rejects.toThrow();
    await check(a, 660000);
    const next = await receipt([second]);
    await next.send();
    await next.review();
    await check(a, 0);
    expect((await read('processinstances', a.id)).parameters.InvoicePaymentRequests).toHaveLength(2);
  });

  it('reserves and confirms exactly once under concurrent submissions', async () => {
    const a = await fixture();
    const pair = await Promise.all([receipt([row(a, 550000)]), receipt([row(a, 550000)])]);
    const sent = await Promise.allSettled(pair.map((r) => r.send()));
    expect(sent.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const winner = pair[sent.findIndex((r) => r.status === 'fulfilled')];
    const approvals = await Promise.allSettled([winner.review(), winner.review()]);
    expect(approvals.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    await check(a, 550000);
  });

  it('returns for correction without changing the financial records and releases the receipt', async () => {
    const a = await fixture(true, 'QazvinSampling');
    const r = await receipt([row(a)], {}, 'correctable');
    await r.send();
    await r.review('return');
    expect((await read('processinstances', a.id)).parameters.InvoicePaymentStatus).toBe('unpaid');
    expect((await read('debts', a.debt)).amount).toBe(1000000);
    const corrected = await receipt([row(a)], {}, 'correctable');
    await corrected.send();
    await corrected.review();
    await check(a, 0);
  });

  it('rolls back every record and the first case if a second invoice changes', async () => {
    const a = await fixture(),
      b = await fixture();
    const r = await receipt([row(a), row(b)]);
    await r.send();
    await collection('invoices').updateOne({ _id: b.invoice }, { $set: { status: 'canceled' } });
    await expect(r.review()).rejects.toThrow();
    expect((await read('invoices', a.invoice)).status).toBe('issued');
    expect((await read('incomes', a.income)).status).toBe('pending');
    expect((await read('debts', a.debt)).isPaid).toBe(false);
    expect((await read('processinstances', a.id)).parameters.InvoicePaymentStatus).toBe('pending');
    expect((await read('processinstances', r.id)).stages[1].status).toBe('active');
    await collection('invoices').updateOne({ _id: b.invoice }, { $set: { status: 'issued' } });
    await r.review();
    await check(a, 0);
    await check(b, 0);
  });

  it('settles only the selected case of a shared invoice', async () => {
    const a = await fixture(),
      b = await fixture();
    await collection('invoices').deleteOne({ _id: b.invoice });
    await collection('invoices').updateOne({ _id: a.invoice }, { $set: { items: [a.income, b.income] } });
    const first = await receipt([row(a)]);
    await first.send();
    await first.review();
    expect(await read('invoices', a.invoice)).toMatchObject({
      status: 'partially',
      remainingRials: 1100000,
    });
    expect((await read('incomes', b.income)).status).toBe('pending');
    expect((await read('debts', b.debt)).isPaid).toBe(false);
    const second = await receipt([row(b)]);
    await second.send();
    await second.review();
    expect(await read('invoices', a.invoice)).toMatchObject({ status: 'paid', receivedRials: 2200000 });
  });

  it('rejects duplicate rows, invalid totals, incorrect FX and false full-payment declarations', async () => {
    const a = await fixture();
    await expect((await receipt([row(a), row(a)])).send()).rejects.toThrow();
    await expect((await receipt([row(a)], { PaymentAmount: '10000' })).send()).rejects.toThrow();
    await expect(
      (
        await receipt([row(a)], {
          PaymentType: 'foreign-account',
          PaymentCurrency: 'euro',
          ForeignAmount: '1',
          ExchangeRate: '1',
        })
      ).send(),
    ).rejects.toThrow();
    await expect(
      (await receipt([{ ...row(a, 1099999), paymentStatus: 'complete' }])).send(),
    ).rejects.toThrow();
    expect((await read('processinstances', a.id)).parameters.InvoicePaymentStatus).toBe('unpaid');
  });

  it('requires an invoice number when multiple open invoices match', async () => {
    const a = await fixture(),
      b = await fixture();
    await collection('incomes').updateOne({ _id: b.income }, { $set: { instanceId: a.id } });
    await collection('processinstances').updateOne(
      { _id: a.id },
      { $set: { 'parameters.InvoiceTotal': '2200000' } },
    );
    const item = row(a, 1100000, 2200000);
    await expect((await receipt([item])).send()).rejects.toThrow(/چند فاکتور/);
    const r = await receipt([{ ...item, internalInvoiceNo: b.no }]);
    await r.send();
    await r.review();
    expect((await read('invoices', a.invoice)).status).toBe('issued');
    expect((await read('invoices', b.invoice)).status).toBe('paid');
    expect((await read('processinstances', a.id)).parameters.InvoiceRemaining).toBe('1100000');
  });

  const direct = (a: Case) =>
    db.transaction((session) =>
      payments.makeInvoicePaid(
        {
          invoiceIds: [String(a.invoice)],
          date: '2026/04/24',
          financialDocumentId: 'TEST',
        } as any,
        actor,
        session,
      ),
    );

  it('prevents a second payment from the separate invoice screen while an inspection receipt is open or paid', async () => {
    const a = await fixture();
    const r = await receipt([row(a)]);
    await r.send();
    await expect(direct(a)).rejects.toThrow(/انتظار/);
    await r.review();
    await expect(direct(a)).rejects.toThrow();
    await check(a, 0);
  });

  it('also closes debt and costs on direct financial approval and rejects a later inspection receipt', async () => {
    const a = await fixture();
    await direct(a);
    expect((await read('invoices', a.invoice)).status).toBe('paid');
    expect((await read('incomes', a.income)).status).toBe('paid');
    expect((await read('debts', a.debt)).isPaid).toBe(true);
    expect((await read('inspectioncosts', a.cost)).caseStatus).toBe('paid');
    expect((await read('processinstances', a.id)).parameters.InvoiceRemaining).toBe('0');
    await expect((await receipt([row(a)])).send()).rejects.toThrow();
  });

  it('preserves a partial amount after return and accepts another identical amount with a new receipt', async () => {
    const a = await fixture();
    const first = await receipt([row(a, 550000)]);
    await first.send();
    await first.review();
    await expect(direct(a)).rejects.toThrow();
    const next = await receipt([row(a, 550000, 550000)]);
    await next.send();
    await next.review('return');
    await check(a, 550000);
    const final = await receipt([row(a, 550000, 550000)]);
    await final.send();
    await final.review();
    await check(a, 0);
  });

  it('serializes competing claims on the same deposit across different cases', async () => {
    const a = await fixture(),
      b = await fixture();
    const options = { ReceiptNo: 'common-bank-number' };
    const pair = await Promise.all([receipt([row(a)], options), receipt([row(b)], options)]);
    const outcomes = await Promise.allSettled(pair.map((r) => r.send()));
    expect(outcomes.filter((o) => o.status === 'fulfilled')).toHaveLength(1);
    expect(outcomes.filter((o) => o.status === 'rejected')).toHaveLength(1);
  });

  it('reconciles an older partially paid case on the last receipt', async () => {
    const a = await fixture();
    await collection('processinstances').updateOne(
      { _id: a.id },
      {
        $set: {
          'parameters.InvoicePaymentStatus': 'partiallyPaid',
          'parameters.InvoiceRemaining': '330000',
        },
      },
    );
    const final = await receipt([row(a, 330000, 330000)]);
    await final.send();
    await final.review();
    await check(a, 0);
  });

  it('cancels a pending receipt, frees its number and blocks cancellation after confirmation', async () => {
    const a = await fixture();
    const r = await receipt([row(a)], { ReceiptNo: '74356' });
    await r.send();
    const cancel = (request: any) =>
      (tasks as any).execute.makeFlowCancel({ rootProcessInstanceId: String(request.id) }, null, actor.id, {
        reason: 'test',
      });
    await cancel(r);
    expect((await read('processinstances', a.id)).parameters.InvoicePaymentStatus).toBe('unpaid');
    const next = await receipt([row(a)], { ReceiptNo: '74356' });
    await next.send();
    await next.review();
    await expect(cancel(next)).rejects.toThrow();
    await check(a, 0);
  });

  it('does not close a case with no linked invoice or a different invoice number', async () => {
    const a = await fixture();
    await expect(
      (await receipt([{ ...row(a), internalInvoiceNo: '9999999999' }])).send(),
    ).rejects.toThrow();
    await collection('invoices').deleteOne({ _id: a.invoice });
    await expect((await receipt([row(a)])).send()).rejects.toThrow(/فاکتور/);
    expect((await read('processinstances', a.id)).parameters.InvoicePaymentStatus).toBe('unpaid');
  });

  it('allocates a partial receipt across income lines once and leaves the other debt open', async () => {
    const a = await fixture(),
      second = oid(),
      another = await fixture();
    await collection('incomes').updateOne({ _id: a.income }, { $set: { total: 400000, tax: 40000 } });
    await collection('incomes').insertOne({
      _id: second,
      instanceId: a.id,
      total: 600000,
      tax: 60000,
      status: 'pending',
    });
    await collection('invoices').updateOne({ _id: a.invoice }, { $set: { items: [a.income, second] } });
    const first = await receipt([row(a, 550000)]);
    await first.send();
    await first.review();
    expect((await read('incomes', a.income)).status).toBe('paid');
    expect(await read('incomes', second)).toMatchObject({
      status: 'partially',
      receivedRials: 110000,
      remainingRials: 550000,
    });
    expect((await read('debts', another.debt)).amount).toBe(1000000);
    const next = await receipt([row(a, 550000, 550000)]);
    await next.send();
    await next.review();
    expect(await read('incomes', second)).toMatchObject({ status: 'paid', receivedRials: 660000 });
    expect((await read('invoices', a.invoice)).status).toBe('paid');
  });

  it('accepts a tax-free sampling invoice and does not invent a customer debt', async () => {
    const a = await fixture(true, 'QazvinSampling');
    await collection('debts').deleteOne({ _id: a.debt });
    await collection('invoices').updateOne({ _id: a.invoice }, { $set: { type: 'unofficial' } });
    await collection('processinstances').updateOne(
      { _id: a.id },
      {
        $set: {
          'parameters.InvoiceTotal': '1000000',
          'parameters.CaseType': 'unofficial',
        },
      },
    );
    const r = await receipt([row(a, 1000000, 1000000)]);
    await r.send();
    await r.review();
    expect(await read('invoices', a.invoice)).toMatchObject({ status: 'paid', receivedRials: 1000000 });
    expect(await collection('debts').countDocuments({ instanceId: a.id })).toBe(0);
  });

  it('rejects a bank deposit already recorded in the older invoice payment flow', async () => {
    const a = await fixture();
    await collection('processinstances').insertOne({
      processDefinitionKey: 'Financial_Invoice_Payment',
      status: 'completed',
      parameters: { PaymentType: 'bank-deposit', ReceiptNo: '۱۲ ۷۷', BankAccount: 'A' },
    });
    const retry = await receipt([row(a)], { ReceiptNo: '1277' });
    await expect(retry.send()).rejects.toThrow(/رسید/);
    const differentAccount = await receipt([row(a)], { ReceiptNo: '1277', BankAccount: 'B' });
    await differentAccount.send();
    await differentAccount.review();
    await check(a, 0);
  });

  it('does not silently approve a replaced receipt attachment', async () => {
    const a = await fixture();
    const r = await receipt([row(a)]);
    await r.send();
    writeFileSync(join(directory, String(r.id)), 'different bytes');
    await expect(r.review()).rejects.toThrow(/مدارک/);
    expect((await read('invoices', a.invoice)).status).toBe('issued');
    expect((await read('debts', a.debt)).isPaid).toBe(false);
  });
});
