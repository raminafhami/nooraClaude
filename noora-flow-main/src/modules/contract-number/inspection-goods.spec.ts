import { BadRequestException } from '@nestjs/common';
import { DispatcherCategoryService } from '../dispatcher-category/dispatcher-category.service';
import { ContractNumberService } from './contract-number.service';

describe('contract registration', () => {
  function fixture() {
    const coverage = new DispatcherCategoryService(
      {} as any,
      { getAllDispatcherDomainCodes: async () => ['01'] } as any,
      { companyDispatcherType: '14' } as any,
    );
    const lookup = jest.spyOn(coverage, 'categorizeCode').mockImplementation(async (code) => [
      { type: '14', domainCode: code === '12345678' ? '99' : '01', inspectionDomain: 'Goods' },
    ]);
    const counter = jest.fn().mockResolvedValue({ code: 10, counter: 1 });
    const service = new ContractNumberService(
      {} as any, { findOneAndUpdate: counter } as any, {} as any, coverage,
    );
    const create = jest.spyOn(service, 'create').mockImplementation(async (data) => data);
    return { service, counter, create, lookup };
  }

  it.each([
    undefined, {}, { goods: [], tariffCodes: ['84219990'] },
    { goods: ['   ‌ '], tariffCodes: ['84219990'] },
    { goods: ['machine'], tariffCodes: [] },
    { goods: ['machine'], tariffCodes: ['84219990', '12'] },
  ])('rejects missing or malformed data before numbering (%p)', async (inspection) => {
    const { service, counter, create } = fixture();
    await expect(service.createCN({ inspection })).rejects.toThrow(BadRequestException);
    expect(counter).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it('rejects one out-of-scope tariff even alongside a valid tariff', async () => {
    const { service, counter, create } = fixture();
    await expect(service.createCN({
      inspection: { goods: ['machine'], tariffCodes: ['84219990', '12345678'] },
    })).rejects.toThrow('12345678');
    expect(counter).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it('does not register when the coverage service is unavailable', async () => {
    const { service, counter, lookup, create } = fixture();
    lookup.mockRejectedValueOnce(new Error('offline'));
    await expect(service.createCN({
      inspection: { goods: ['machine'], tariffCodes: ['84219990'] },
    })).rejects.toThrow('offline');
    expect(counter).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it('checks both codes before issuing a single contract', async () => {
    const { service, counter, create, lookup } = fixture();
    const inspection = { goods: ['machine'], tariffCodes: ['84219990', '01234567'] };
    await expect(service.createCN({ inspection })).resolves.toMatchObject({ inspection });
    expect(lookup).toHaveBeenCalledTimes(2);
    expect(counter).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledTimes(1);
  });
});
