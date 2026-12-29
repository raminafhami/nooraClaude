import {
  ConflictException,
  Injectable,
  OnModuleInit,
} from '@nestjs/common';
import { ContractNumberRepositoryImpl } from './repository/contract-number.repository';
import { ContractNumberDocument } from './schemas/contract-number.schema';
import { CrudService } from 'src/shared/crud/service/crud.service';
import { IndicatorService } from '../indicator/indicator.service';
import { CreateContractNumberDto } from './dto/create-contract-number.dto';
import { BuyerCodeRepositoryImpl } from './repository/buyer-code.repository';
import * as moment from 'moment-jalaali';

import { assertInspectionGoods } from './inspection-goods';
import { DispatcherCategoryService } from '../dispatcher-category/dispatcher-category.service';

@Injectable()
export class ContractNumberService
  extends CrudService<ContractNumberDocument>
  implements OnModuleInit
{
  constructor(
    private contractNumberRepositoryImpl: ContractNumberRepositoryImpl,
    private buyerCodeRepositoryImpl: BuyerCodeRepositoryImpl,
    private indicatorService: IndicatorService,
    private readonly dispatcherCategories: DispatcherCategoryService,
  ) {
    super(contractNumberRepositoryImpl);
  }
  async onModuleInit() {
    const buyerIndicatorExists = await this.indicatorService.findOne({
      where: { key: 'BuyerCode' },
    });

    if (!buyerIndicatorExists) {
      await this.indicatorService.create({
        title: 'شماره خریدار',
        counter: 1000,
        format: '${counter}',
        key: 'BuyerCode',
      });
    }
  }

  /**
   * Blocks create/update when another non-deleted contract already uses the
   * same inspection.referenceNo. Returns the conflicting contract when found.
   */
  async findDuplicateByReferenceNo(
    referenceNo: string | undefined | null,
    excludeId?: string,
  ) {
    const trimmed = referenceNo?.trim();
    if (!trimmed) return null;

    const where: Record<string, unknown> = {
      'inspection.referenceNo': trimmed,
      isDeleted: { $ne: true },
    };
    if (excludeId) {
      where._id = { $ne: excludeId };
    }

    return this.contractNumberRepositoryImpl.findOne(where as any);
  }

  async assertUniqueReferenceNo(
    referenceNo: string | undefined | null,
    excludeId?: string,
  ) {
    const existing = await this.findDuplicateByReferenceNo(
      referenceNo,
      excludeId,
    );
    if (existing) {
      throw new ConflictException({
        message:
          'شماره مرجع تکراری است. قرارداد موجود را انتخاب کنید و از همان ادامه دهید.',
        existingContractId: String((existing as any).id || (existing as any)._id),
        existingContractCn: (existing as any).cn,
      });
    }
  }

  async validateInspectionTariffs(inspection: unknown) {
    await assertInspectionGoods(inspection, this.dispatcherCategories);
  }

  async createCN(createContractNumberDto: any) {
    await this.validateInspectionTariffs(createContractNumberDto?.inspection);
    await this.assertUniqueReferenceNo(
      createContractNumberDto?.inspection?.referenceNo,
    );

    let buyerCode = await this.buyerCodeRepositoryImpl.findOneAndUpdate(
      { buyerId: createContractNumberDto.buyerId },
      {
        $inc: { counter: 1 },
      },
    );
    if (!buyerCode) {
      const code = await this.indicatorService.findByKeyAndIncrement(
        'BuyerCode',
      );
      buyerCode = await this.buyerCodeRepositoryImpl.create({
        code,
        buyerId: createContractNumberDto.buyerId,
      });
    }
    const cn = `${moment().format('jYY')}-${buyerCode.code}-${
      buyerCode.counter
    }`;
    return this.create({
      ...createContractNumberDto,
      cn,
    });
  }

  async getContractNo(contractId: string) {
    const contractnumber = await this.findById(contractId);
    if (!contractnumber) return null;

    return contractnumber.cn;
  }
}
