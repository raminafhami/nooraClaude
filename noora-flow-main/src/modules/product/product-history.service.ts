import { Injectable } from '@nestjs/common';
import { ClientSession, Types, isValidObjectId } from 'mongoose';
import { CrudService } from 'src/shared/crud/service/crud.service';
import {
  buildAssigneeProductCodesFilter,
  collectUnusedCodes,
} from './product-history.query';
import { ProductHistoryDocument } from './schemas/product-history.schema';
import { ProductHistoryRepositoryImpl } from './repository/product-history.repository';

@Injectable()
export class ProductHistoryService extends CrudService<ProductHistoryDocument> {
  constructor(
    private readonly productHistoryRepositoryImpl: ProductHistoryRepositoryImpl,
  ) {
    super(productHistoryRepositoryImpl);
  }

  createTransfer(data: Partial<ProductHistoryDocument>, session: ClientSession) {
    const history = new this.productHistoryRepositoryImpl.model(data);
    return history.save({ session });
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
   * Native `$in` (ObjectId + string) — see product-history.query.ts.
   */
  async getAssigneeProductCodes(productId: string, assigneeId: string) {
    if (!isValidObjectId(productId) || !isValidObjectId(assigneeId)) {
      return { productId, productName: '', unUsedCodes: [] as number[] };
    }

    const filter = buildAssigneeProductCodesFilter(
      productId,
      assigneeId,
      (id) => new Types.ObjectId(id),
    );

    // Native collection: skip Mongoose $expr / ObjectId query casting.
    const histories = await this.productHistoryRepositoryImpl.model.collection
      .find(filter)
      .toArray();

    const unUsedCodes = collectUnusedCodes(
      histories.map((row) => ({ unUsedCodes: row.unUsedCodes })),
    );

    const product = await this.productHistoryRepositoryImpl.model.db
      .collection('products')
      .findOne(
        { _id: new Types.ObjectId(productId) },
        { projection: { name: 1 } },
      );

    return {
      productId,
      productName: product?.['name'] ?? '',
      unUsedCodes,
    };
  }
}
