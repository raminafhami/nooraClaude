import { InvoiceStatuses } from 'src/common/const/enums';
import { UserFilesService } from '../user-files/user-files.service';
import { InvoiceController } from './invoice.controller';

describe('financial invoice signature', () => {
  const signature = 'data:image/png;base64,QUJD';
  function signer(ids: string[]) {
    const find = jest.fn().mockReturnValueOnce({
      toArray: async () => [{ _id: 'finance' }],
    }).mockReturnValueOnce({
      limit: () => ({ toArray: async () => ids.map((_id) => ({ _id })) }),
    });
    const service = new UserFilesService({
      model: { db: { collection: () => ({ find }) } },
    } as any);
    const read = jest.spyOn(service, 'getUserSignature').mockResolvedValue(signature);
    const controller = new InvoiceController(service, undefined, undefined);
    return { service, read, controller, find };
  }

  it('uses the single active finance manager for printed data only', async () => {
    const { controller, read, find } = signer(['manager']);
    const invoice = { issueNo: '127', status: InvoiceStatuses.Issued };
    const data = await controller['printData'](invoice as any);
    expect(find.mock.calls[0][0].$or).toContainEqual({ name: 'Financial Manager' });
    expect(find.mock.calls[1][0]).toMatchObject({ isActive: true, groups: { $in: expect.arrayContaining(['finance']) } });
    expect(read).toHaveBeenCalledWith('manager', 'data-url');
    expect(data.sellerSignature).toBe(signature);
    expect(invoice).not.toHaveProperty('sellerSignature');
  });

  it.each([{ status: InvoiceStatuses.Active }, { issueNo: '127', status: InvoiceStatuses.Canceled }])(
    'does not sign proformas or canceled invoices', async (invoice) => {
      const { controller, find } = signer(['manager']);
      expect((await controller['printData'](invoice as any)).sellerSignature).toBeNull();
      expect(find).not.toHaveBeenCalled();
    },
  );

  it.each([0, 2])('never guesses the signer when %i managers are active', async (count) => {
    const { service, read } = signer(['one', 'two'].slice(0, count));
    await expect(service.getFinancialManagerSignature()).rejects.toThrow('مدیر مالی');
    expect(read).not.toHaveBeenCalled();
  });

  it('rejects a missing confirmed signature', async () => {
    const { service, read } = signer(['manager']);
    read.mockResolvedValueOnce(null);
    await expect(service.getFinancialManagerSignature()).rejects.toThrow('امضا');
  });
});
