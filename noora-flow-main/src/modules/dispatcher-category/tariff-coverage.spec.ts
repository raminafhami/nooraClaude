import { BadRequestException } from '@nestjs/common';
import { AppController } from '../../app.controller';
import * as pdf from '../files/file.utils';
import { ProcessInstanceService } from '../process-instances/process-instances.service';
import { DispatcherCategoryService } from './dispatcher-category.service';

describe('tariff coverage for generated files', () => {
  const valid = '84219990';
  const alsoValid = '01234567';
  const rejected = '12345678';
  let coverage: DispatcherCategoryService;

  beforeEach(() => {
    coverage = new DispatcherCategoryService(
      {} as any,
      { getAllDispatcherDomainCodes: async () => ['01', '02'] } as any,
      { companyDispatcherType: '14' } as any,
    );
    jest.spyOn(coverage, 'categorizeCode').mockImplementation(async (code) => {
      if (code === rejected) {
        return [{ type: '14', domainCode: '99', inspectionDomain: 'Other' }];
      }
      return [
        { type: '14', domainCode: '99', inspectionDomain: 'Other' },
        {
          type: '14',
          domainCode: code === valid ? '01' : '02',
          inspectionDomain: code === valid ? 'Equipment' : 'Food',
        },
      ];
    });
  });

  afterEach(() => jest.restoreAllMocks());

  it('derives only active groups for every accepted code, including Persian digits', async () => {
    await expect(coverage.assertTariffCoverage({
      CustomsTariffNos: [valid],
      Goods: [{ customTariffNoOrHsCode: '۰۱۲۳۴۵۶۷' }],
    })).resolves.toEqual([
      { code: valid, domainCode: '01', title: 'Equipment' },
      { code: alsoValid, domainCode: '02', title: 'Food' },
    ]);
  });

  it('identifies an out-of-domain code in a mixed set', async () => {
    await expect(coverage.assertTariffCoverage({
      GoodsCustomTariffNos: `${valid},${rejected}`,
    })).rejects.toThrow(rejected);
  });

  it('allows a document with multiple in-domain codes to reach the renderer', async () => {
    const processInstances = Object.create(ProcessInstanceService.prototype);
    processInstances.dispatcherCategories = coverage;
    processInstances.findOne = jest.fn().mockResolvedValue({
      parameters: { GoodsCustomTariffNos: `${valid},${alsoValid}` },
    });
    const createPdf = jest.spyOn(pdf, 'generatePdfStream').mockResolvedValue(Buffer.from('%PDF-'));
    const res = { set: jest.fn() };
    const controller = new AppController(
      undefined, coverage, undefined, undefined, undefined, undefined,
      processInstances,
    );
    await controller.exportToPdfFromVariables(
      res as any,
      {
        templateName: 'inspection/bank-coi/Certificate.html',
        outputFileName: 'certificate',
        download: true,
        instanceId: '5df40ac1537f2c5bd8cb9179',
        data: { caseNo: '1000' },
      },
    );
    expect(createPdf).toHaveBeenCalledTimes(1);
    expect(res.set).toHaveBeenCalledWith(expect.objectContaining({
      'Content-Type': 'application/pdf',
    }));
  });

  it('rejects before rendering when the saved case contains one out-of-domain code', async () => {
    const processInstances = Object.create(ProcessInstanceService.prototype);
    processInstances.dispatcherCategories = coverage;
    processInstances.findOne = jest.fn().mockResolvedValue({
      parameters: { Goods: [
        { customTariffNoOrHsCode: valid },
        { customTariffNoOrHsCode: rejected },
      ] },
    });
    const createPdf = jest.spyOn(pdf, 'generatePdfStream');
    const controller = new AppController(
      undefined, coverage, undefined, undefined, undefined, undefined,
      processInstances,
    );
    await expect(controller.exportToPdfFromVariables(
      {} as any,
      {
        templateName: 'inspection/coi/Certificate.html',
        outputFileName: 'cover',
        download: true,
        instanceId: '5df40ac1537f2c5bd8cb9179',
        data: { Goods: [{ customTariffNoOrHsCode: valid }] },
      },
    )).rejects.toThrow(BadRequestException);
    expect(createPdf).not.toHaveBeenCalled();
  });
});
