import { BadRequestException } from '@nestjs/common';
import type { DispatcherCategoryService } from '../dispatcher-category/dispatcher-category.service';
import { TARIFF_CODE_PATTERN } from '../dispatcher-category/tariff-values';

export async function assertInspectionGoods(
  inspection: unknown,
  categories: Pick<DispatcherCategoryService, 'assertTariffCoverage'>,
) {
  const { goods, tariffCodes } = (inspection ?? {}) as { goods?: unknown; tariffCodes?: unknown };
  if (!Array.isArray(goods) || !goods.length ||
      goods.some((name) => typeof name !== 'string' || !name.replace(/[\s\u200b-\u200f\ufeff]/g, ''))) {
    throw new BadRequestException('نام کالا را وارد کنید.');
  }
  if (!Array.isArray(tariffCodes) || !tariffCodes.length) {
    throw new BadRequestException('حداقل یک کد تعرفه گمرکی وارد کنید.');
  }
  if (tariffCodes.some((code) => typeof code !== 'string' || !TARIFF_CODE_PATTERN.test(code))) {
    throw new BadRequestException('هر کد تعرفه گمرکی باید ۸ رقم باشد.');
  }
  // This check must complete before assigning a contract number or advancing any counter.
  await categories.assertTariffCoverage(inspection);
}
