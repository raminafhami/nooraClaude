import { BadRequestException, Injectable } from '@nestjs/common';
import { AppConfigService } from 'src/config/app/config.service';
import { CrudService } from 'src/shared/crud/service/crud.service';
import { RedisService } from '../redis/redis.service';
import { DispatcherCategoryDocument } from './schemas/dispatcher-category.schema';
import { DispatcherCategoryRepositoryImpl } from './repository/dispatcher-category.repository';

const TARIFF_CODE_PATTERN = /^\d{8}$/;

export type CompanyTariffLookup = {
  categories: Array<{
    id?: string;
    name?: string;
    type: string;
    domainCode: string;
    inspectionDomain?: string;
    activeForCompany: boolean;
  }>;
  existInYourDomainCode: boolean;
};

@Injectable()
export class DispatcherCategoryService extends CrudService<DispatcherCategoryDocument> {
  constructor(
    private dispatcherCategoryRepositoryImpl: DispatcherCategoryRepositoryImpl,
    private redisService: RedisService,
    private appConfigService: AppConfigService,
  ) {
    super(dispatcherCategoryRepositoryImpl);
  }

  async categorizeCode(code: string): Promise<any[]> {
    const result = await this.dispatcherCategoryRepositoryImpl.model.aggregate([
      {
        $match: {
          $expr: {
            $and: [
              {
                $gt: [
                  {
                    $size: {
                      $filter: {
                        input: '$include',
                        as: 'pattern',
                        cond: {
                          $regexMatch: {
                            input: code,
                            regex: '$$pattern',
                          },
                        },
                      },
                    },
                  },
                  0,
                ],
              },
              {
                $eq: [
                  {
                    $size: {
                      $filter: {
                        input: '$exclude',
                        as: 'pattern',
                        cond: {
                          $regexMatch: {
                            input: code,
                            regex: '$$pattern',
                          },
                        },
                      },
                    },
                  },
                  0,
                ],
              },
            ],
          },
        },
      },
      {
        $project: {
          _id: 0,
          id: 1,
          name: 1,
          type: 1,
          domainCode: 1,
          inspectionDomain: 1,
        },
      },
    ]);

    return result.length > 0 ? result : [];
  }

  async lookupCompanyTariff(code: string): Promise<CompanyTariffLookup> {
    if (!TARIFF_CODE_PATTERN.test(code)) {
      throw new BadRequestException('کد تعرفه گمرکی باید ۸ رقم باشد.');
    }

    const categories = await this.categorizeCode(code);
    const companyDispatcherType =
      this.appConfigService.companyDispatcherType || '14';

    const matchingCompanyCategories = categories.filter(
      (category) =>
        category.type === companyDispatcherType && category.domainCode,
    );
    const activeCodes = matchingCompanyCategories.length
      ? new Set(await this.redisService.getAllDispatcherDomainCodes())
      : new Set<string>();
    const existInYourDomainCode = matchingCompanyCategories.some((category) =>
      activeCodes.has(category.domainCode),
    );

    return {
      categories: categories.map((category) => ({
        ...category,
        activeForCompany:
          category.type === companyDispatcherType &&
          activeCodes.has(category.domainCode),
      })),
      existInYourDomainCode,
    };
  }

  /** Hard-require 8 digits + company domain coverage. */
  async assertCompanyTariffCode(code: string): Promise<CompanyTariffLookup> {
    const result = await this.lookupCompanyTariff(code);
    if (!result.categories.length) {
      throw new BadRequestException('کد تعرفه مورد نظر یافت نشد.');
    }
    if (!result.existInYourDomainCode) {
      throw new BadRequestException('کد تعرفه خارج از دامنه شرکت است.');
    }
    return result;
  }

  async assertCompanyTariffCodes(codes: string[] | undefined | null) {
    if (!codes?.length) return;
    for (const code of codes) {
      await this.assertCompanyTariffCode(String(code));
    }
  }
}
