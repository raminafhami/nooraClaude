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
   * Compares ids as strings so ObjectId/string storage still matches.
   * Uses $convert with onNull/onError — plain $toString(null) breaks the
   * whole query on Mongo 4.4 when sibling branch rows have userId: null.
   */
  async getAssigneeProductCodes(productId: string, assigneeId: string) {
    if (!isValidObjectId(productId) || !isValidObjectId(assigneeId)) {
      return { productId, productName: '', unUsedCodes: [] as number[] };
    }

    const asString = (field: string) => ({
      $convert: {
        input: field,
        to: 'string',
        onNull: '',
        onError: '',
      },
    });

    const histories = await this.productHistoryRepositoryImpl.model
      .find({
        $expr: {
          $and: [
            { $eq: [asString('$productId'), productId] },
            { $eq: [asString('$userId'), assigneeId] },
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
