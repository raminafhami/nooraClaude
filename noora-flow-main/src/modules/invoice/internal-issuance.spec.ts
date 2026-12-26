import { InvoiceService } from './invoice.service';

describe('invoice issue mode', () => {
  const prior = process.env.INVOICE_ISSUANCE_MODE;
  afterEach(() => {
    if (prior === undefined) delete process.env.INVOICE_ISSUANCE_MODE;
    else process.env.INVOICE_ISSUANCE_MODE = prior;
  });
  function fixture(change = {}) {
    delete process.env.INVOICE_ISSUANCE_MODE;
    const invoice = {
      status: 'active',
      invoiceNo: '1546',
      type: 'official',
      items: ['income'],
      recipient: {},
      ...change,
    };
    const repo = {
      findWithOutPagination: jest.fn().mockResolvedValue([{ ...invoice, _id: 'id' }]),
      updateById: jest.fn(),
      updateMany: jest.fn(),
      findById: jest.fn().mockResolvedValue(invoice),
      updateOne: jest.fn().mockResolvedValue({ matchedCount: 1 }),
    };
    const income = { updateMany: jest.fn() };
    const sepidar = {
      insertInvoice: jest.fn(),
      getDlCodeByNationalCode: jest.fn(),
    };
    const service: InvoiceService = Object.assign(
      Object.create(InvoiceService.prototype),
      {
        invoiceRepository: repo,
        incomeService: income,
        financialService: sepidar,
      },
    );
    const session = {} as any;
    const issue = () => service.issue('id', { id: 'person' } as any, session);
    return { service, repo, income, sepidar, session, issue };
  }
  it('issues using the internal number with no Sepidar customer or call', async () => {
    const { repo, income, sepidar, session, issue } = fixture();
    await expect(issue()).resolves.toBe('1546');
    expect(repo.updateOne).toHaveBeenCalledWith(
      expect.objectContaining({ _id: 'id', status: 'active' }),
      expect.objectContaining({
        status: 'issued',
        issuedBy: 'person',
        issueNo: '1546',
        issuedAt: expect.any(Date),
        issuanceSource: 'internal',
      }),
      session,
    );
    expect(income.updateMany).toHaveBeenCalledWith(
      { _id: { $in: ['income'] } },
      { status: 'pending' },
      session,
    );
    expect(sepidar.getDlCodeByNationalCode).not.toHaveBeenCalled();
    expect(sepidar.insertInvoice).not.toHaveBeenCalled();
  });
  it.each([
    { status: 'paid' },
    { status: 'canceled' },
    { issueNo: '9876' },
    { items: [] },
    { lock: Date.now() + 1e6 },
  ])('prevents invalid issue %p', async (change) => {
    const { repo, issue } = fixture(change);
    await expect(issue()).rejects.toThrow();
    expect(repo.updateOne).not.toHaveBeenCalled();
  });
  it('does not modify income after a concurrent issue', async () => {
    const { repo, income, issue } = fixture();
    repo.updateOne.mockResolvedValue({ matchedCount: 0 });
    await expect(issue()).rejects.toThrow();
    expect(income.updateMany).not.toHaveBeenCalled();
  });
  it.each(['', 'V-194'])('can pay internally with voucher "%s"', async (voucher) => {
    const { repo, service, income, session, sepidar } = fixture();
    const sync = jest.spyOn(service as any, 'syncInstancesPaymentStatus').mockResolvedValue(undefined);
    const result = await service.makeInvoicePaid(
      { invoiceIds: ['id'], date: '2026/12/14', financialDocumentId: voucher || undefined } as any,
      { id: 'person' } as any,
      session,
    );
    expect(result).toBe(voucher);
    expect(repo.updateOne).toHaveBeenCalledTimes(1);
    expect(repo.updateById).toHaveBeenCalledWith(
      'id', expect.objectContaining({ status: 'paid' }), session,
    );
    expect(income.updateMany).toHaveBeenLastCalledWith(
      { _id: { $in: ['income'] } }, { status: 'paid' }, session,
    );
    if (voucher) {
      expect(repo.updateMany).toHaveBeenCalledWith(
        { _id: { $in: ['id'] } }, { financialDocumentId: voucher }, session,
      );
    } else {
      expect(repo.updateMany).not.toHaveBeenCalled();
    }
    expect(sync).toHaveBeenCalledWith(['id'], session);
    expect(sepidar.insertInvoice).not.toHaveBeenCalled();
  });
  it('preserves explicit accounting integration', async () => {
    const { service, issue } = fixture();
    process.env.INVOICE_ISSUANCE_MODE = 'sepidar';
    const remote = jest.spyOn(service as any, 'issueInSepidar').mockResolvedValue('7788');
    await expect(issue()).resolves.toBe('7788');
    expect(remote).toHaveBeenCalledTimes(1);
  });
});
