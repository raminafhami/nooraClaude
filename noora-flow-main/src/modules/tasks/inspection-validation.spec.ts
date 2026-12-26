import { validateInspectionStep } from './inspection-validation';
import { includeReceiptFields, receiptRials, validateForeignReceipt } from './foreign-receipt';

const ic = 'Inspection_Case_IC';
const bank = 'Inspection_Case_Bank_COI';
const row = {
  description: 'Valve',
  qty: '5',
  packingOrUnit: 'box',
  customTariffNoOrHsCode: '84219990',
  document: 'ISO 9001:2015',
};
const valid = {
  ProformaDate: '2026/03/18',
  BillOfLadingDate: '2026-03-19',
  Goods: [row],
};

describe('IC and bank certificate submission', () => {
  it.each([ic, bank])(
    'checks chronological order, accepting the same day for %s',
    (process) => {
      const submit = (date: string) =>
        validateInspectionStep(process, 'CertificateForm', {
          ...valid,
          BillOfLadingDate: date,
        });
      expect(() => submit('2026/3/17')).toThrow('بارنامه');
      expect(() => submit('2026/02/30')).toThrow('معتبر');
      expect(() => submit('۲۰۲۶/۰۳/۱۸')).not.toThrow();
      expect(() => submit('2026-03-19')).not.toThrow();
    },
  );
  it('only enforces initial tariff and description on forward', () => {
    expect(() =>
      validateInspectionStep(bank, 'InitialForm', {
        InitialFormStatus: 'cancel',
      }),
    ).not.toThrow();
    expect(() =>
      validateInspectionStep(bank, 'InitialForm', { GoodsDescriptions: ' ' }),
    ).toThrow('شرح');
    expect(() =>
      validateInspectionStep(bank, 'InitialForm', { GoodsDescriptions: 'A' }),
    ).toThrow('تعرفه');
  });
  it.each([{ goods: null }, { goods: [] }, { goods: undefined }])(
    'rejects absent goods %p',
    ({ goods }) => {
      expect(() =>
        validateInspectionStep(bank, 'CertificateForm', {
          ...valid,
          Goods: goods,
        }),
      ).toThrow('ردیف');
    },
  );
  it.each([
    ['description', '   '],
    ['packingOrUnit', ''],
    ['document', '0'],
    ['document', '۱۴۰۴/۰۵/۰۱'],
    ['document', '-'],
    ['qty', '-2'],
    ['qty', '0'],
    ['qty', '1.2'],
    ['customTariffNoOrHsCode', ''],
    ['customTariffNoOrHsCode', '84219990,123'],
  ])('rejects invalid %s in row two (%s)', (key, value) => {
    expect(() =>
      validateInspectionStep(bank, 'CertificateForm', {
        ...valid,
        Goods: [row, { ...row, [key]: value }],
      }),
    ).toThrow('ردیف 2');
  });
  it('leaves return and unrelated steps open and rechecks at issuance', () => {
    expect(() =>
      validateInspectionStep(bank, 'CertificateReview', {
        CertificateReviewStatus: 'return',
      }),
    ).not.toThrow();
    expect(() =>
      validateInspectionStep(bank, 'CertificateReview', {
        ...valid,
        Goods: [],
        CertificateReviewStatus: 'confirm',
      }),
    ).toThrow();
    expect(() =>
      validateInspectionStep(ic, 'CertificateIssuance', {
        ...valid,
        BillOfLadingDate: '2025/03/20',
        CertificateIssuanceStatus: 'confirm',
      }),
    ).toThrow();
    expect(() =>
      validateInspectionStep(ic, 'CertificateForm', {
        ...valid,
        Goods: [],
        InspectionDate: '2026/03/01',
      }),
    ).not.toThrow();
    expect(() =>
      validateInspectionStep('Inspection_Case_COI', 'CertificateForm', {}),
    ).not.toThrow();
  });
});

describe('foreign inspection receipts', () => {
  const payment = {
    PaymentType: 'foreign-account',
    PaymentCurrency: 'euro',
    ForeignAmount: '12.75',
    ExchangeRate: '500000',
    PaymentAmount: '6375000',
    CaseItems: [{ paymentAmount: '5000000' }, { paymentAmount: '1375000' }],
  };
  it('converts and reconciles multiple cases', () => {
    expect(receiptRials('۱۲٫۷۵', '۵۰۰۰۰۰')).toBe('6375000');
    expect(receiptRials('0.035', '100')).toBe('4');
    expect(receiptRials('10.5', '2.1')).toBe('22');
    expect(() => validateForeignReceipt(payment)).not.toThrow();
  });
  it.each([
    { PaymentCurrency: 'rial' },
    { PaymentCurrency: 'xxx' },
    { PaymentAmount: '6374999' },
    { ForeignAmount: '-5' },
    { ExchangeRate: '0' },
    { ExchangeRate: '1e2' },
    { CaseItems: [] },
    { CaseItems: [{ paymentAmount: '6375000.5' }] },
  ])('rejects invalid amounts or currency %p', (change) => {
    expect(() => validateForeignReceipt({ ...payment, ...change })).toThrow();
  });
  it('leaves domestic receipt and cancellation unchanged', () => {
    expect(() => validateForeignReceipt({ PaymentType: 'bank-deposit' })).not.toThrow();
    expect(() =>
      validateForeignReceipt({
        PaymentType: 'foreign-account',
        PaymentFormStatus: 'cancel',
      }),
    ).not.toThrow();
  });
});

it('keeps foreign receipt details on reassignment and draft save without leaking into other workflows', () => {
  const instance = {
    processDefinitionKey: 'Inspection_Payment_ReceiptRecord',
    parameters: { PaymentCurrency: 'dollar', ForeignAmount: '150', ExchangeRate: '750000' },
  };
  const fields = [{ key: 'ForeignAmount', value: '150' }];
  includeReceiptFields(instance, fields);
  includeReceiptFields(instance, fields);
  expect(Object.fromEntries(fields.map(({ key, value }) => [key, value]))).toEqual(instance.parameters);
  expect(fields).toHaveLength(3);
  const unrelated = [];
  includeReceiptFields({ ...instance, processDefinitionKey: 'Inspection_Case_IC' }, unrelated);
  expect(unrelated).toHaveLength(0);
});
