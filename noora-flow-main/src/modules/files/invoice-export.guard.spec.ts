import { InvoiceExportGuard } from './invoice-export.guard';
import { PermissionAction, Subjects } from '../iam/authentication/enums';

describe('signed process invoice access', () => {
  function fixture(template: string, authenticated: boolean, allowed: boolean) {
    const canActivate = jest.fn().mockResolvedValue(authenticated);
    const can = jest.fn().mockReturnValue(allowed);
    const createForUser = jest.fn().mockResolvedValue({ can });
    const guard = new InvoiceExportGuard({ canActivate } as any, { createForUser } as any);
    const request = { query: { template }, user: { id: 'tester' } };
    const context = { switchToHttp: () => ({ getRequest: () => request }) };
    return { run: () => guard.canActivate(context as any), canActivate, createForUser, can };
  }

  it.each(['inspection/shared/Invoice.html', 'inspection/sampling/shared/Invoice.html'])(
    'requires authentication and invoice read access for %s', async (template) => {
      const anonymous = fixture(template, false, false);
      expect(await anonymous.run()).toBe(false);
      expect(anonymous.createForUser).not.toHaveBeenCalled();
      expect(await fixture(template, true, false).run()).toBe(false);
      const reader = fixture(template, true, true);
      expect(await reader.run()).toBe(true);
      expect(reader.can).toHaveBeenCalledWith(PermissionAction.READ, Subjects.INVOICES);
    },
  );

  it('keeps certificate access independent of invoice permissions', async () => {
    const certificate = fixture('inspection/ic/Certificate.html', false, false);
    expect(await certificate.run()).toBe(true);
    expect(certificate.canActivate).not.toHaveBeenCalled();
  });
});
