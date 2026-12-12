import { Injectable } from '@nestjs/common';
import { isValidObjectId } from 'mongoose';
import { CrudService } from 'src/shared/crud/service/crud.service';
import { ProductHistoryDocument } from './schemas/product-history.schema';
import { ProductHistoryRepositoryImpl } from './repository/product-history.repository';

@Injectable()
export class ProductHistoryService extends CrudService<ProductHistoryDocument> {
  constructor(
    private readonly productHistoryRepositoryImpl: ProductHistoryRepositoryImpl,
  ) {
    super(productHistoryRepositoryImpl);
  }

  async getListHistory(productIds: string[], branchId: string) {
    const histories = await this.productHistoryRepositoryImpl.model
      .find({
        productId: { $in: productIds },
        branchId,
      })
      .populate('productId');

    const groupByProduct = histories.reduce((group, history) => {
      const { productId } = history;
      group[productId['id']] = group[productId['id']] ?? {};
      if (Object.keys(group[productId['id']]).length != 0) {
        group[productId['id']].unUsedCodes = group[
          productId['id']
        ].unUsedCodes.concat(history.unUsedCodes);
      } else {
        group[productId['id']] = {
          unUsedCodes: history.unUsedCodes,
          productName: productId['name'],
          productId: productId['id'],
        };
      }

      return group;
    }, {});
    return Object.values(groupByProduct);
  }

  /**
   * Unused serials issued to a personnel user (warehouse خروج → پرسنل).
   * Compares `producthistories.userId` to the sampler user id as strings so
   * ObjectId/string storage differences still match (Biglari-style assignments).
   */
  async getAssigneeProductCodes(productId: string, assigneeId: string) {
    if (!isValidObjectId(productId) || !isValidObjectId(assigneeId)) {
      return { productId, productName: '', unUsedCodes: [] as number[] };
    }

    const histories = await this.productHistoryRepositoryImpl.model
      .find({
        $expr: {
          $and: [
            { $eq: [{ $toString: '$productId' }, productId] },
            { $eq: [{ $toString: '$userId' }, assigneeId] },
          ],
        },
      })
      .populate('product');

    const unUsedCodes = histories.reduce((codes, history) => {
      if (history.unUsedCodes?.length) {
        return codes.concat(history.unUsedCodes);
      }
      return codes;
    }, [] as number[]);

    const productDoc =
      histories?.[0]?.['product'] ?? histories?.[0]?.productId ?? null;

    return {
      productId,
      productName: productDoc?.['name'] ?? '',
      unUsedCodes,
    };
  }
}
