import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ClientSession, Types } from 'mongoose';
import { ActiveUserData } from '../iam/authentication/interfaces/active-user-data.interface';
import { ProductService } from './product.service';
import { MovementDto } from './dto/movement.dto';
import { Delivery, initial, Lot, numbered, requireStock, StockLedger } from './stock-ledger';

type WarehouseProduct = {
  _id: Types.ObjectId;
  stock: Lot[];
  inventoryVersion?: number;
  archivedAt?: Date;
  categoryId: Types.ObjectId;
  operationalKey?: string;
  alertThreshold: number;
  name: string;
};

type ProductPatch = Partial<
  Pick<WarehouseProduct, 'name' | 'categoryId' | 'operationalKey' | 'alertThreshold'>
>;
type Correction = {
  kind: 'stock' | 'transfers' | 'balance';
  rowId: string;
  version: number;
  changes?: MovementDto;
  availableQuantity?: number;
  metadata?: ProductPatch;
};

export const inventoryChanged =
  'اطلاعات انبار تغییر کرده است. صفحه را تازه و ردیف را دوباره بررسی کنید.';

@Injectable()
export class StockCorrectionService {
  constructor(private readonly products: ProductService) {}

  async read(id: string, session: ClientSession) {
    const db = this.products.model.db.db;
    requireStock(/^[0-9a-f]{24}$/.test(id), 'شناسه کالا معتبر نیست.');
    const productId = new Types.ObjectId(id);
    const product = await db
      .collection<WarehouseProduct>('products')
      .findOne({ _id: productId, archivedAt: null }, { session });
    if (!product) throw new NotFoundException('کالای فعال پیدا نشد.');
    const filter = { productId: { $in: [productId, id] } };
    const rows = await db.collection<Delivery>('producthistories').find(filter, { session }).toArray();
    const used = await db
      .collection('samplinginventoryconsumptions')
      .find(filter, { session, projection: { code: 1 } })
      .toArray();
    const ledger = new StockLedger(product.stock, rows, new Set(used.map((r) => r.code)));
    return { product, ledger };
  }

  async correct(id: string, command: Correction, actor: ActiveUserData) {
    const { rowId, version, kind, changes, metadata } = command;
    requireStock(
      Number.isSafeInteger(version) && version >= 0,
      'لطفاً صفحه را تازه کنید و دوباره تلاش کنید.',
    );
    if (changes?.userId) await this.products.assertPersonnelDestination(changes.userId);
    const connection = this.products.model.db;
    await connection.transaction(async (session) => {
      const db = connection.db;
      const { product, ledger } = await this.read(id, session);
      if ((product.inventoryVersion ?? 0) !== version) throw new ConflictException(inventoryChanged);
      const histories = db.collection<Delivery>('producthistories');
      const delivery = ledger.rows.find((r) => String(r._id) === rowId);
      const lot =
        kind === 'transfers'
          ? ledger.links.get(delivery)
          : ledger.lots.find((l) => String(l._id) === rowId);
      if (!lot) throw new ConflictException(inventoryChanged);
      if (changes && kind === 'transfers' && !numbered(delivery))
        requireStock(changes.startIndex == null, 'کالای تعدادی شماره شروع ندارد.');
      const before = { stock: { ...lot }, delivery: kind === 'transfers' ? { ...delivery } : undefined };
      const removing = kind !== 'balance' && !changes;
      if (kind === 'balance') {
        const total = ledger.lots.reduce((sum, l) => sum + l.quantity, 0);
        const delta = command.availableQuantity - total;
        requireStock(
          Number.isSafeInteger(delta) && lot.quantity + delta >= 0,
          'مانده ردیف انتخابی برای این کاهش کافی نیست. ردیف‌های ورود را جداگانه اصلاح کنید.',
        );
        ledger.editLot(lot, initial(lot) + delta);
      } else if (kind === 'stock') {
        if (removing) ledger.removeLot(lot);
        else ledger.editLot(lot, changes.quantity, changes.startIndex, changes.unit);
      } else {
        ledger.editDelivery(delivery, changes);
        if (removing) await histories.deleteOne({ _id: delivery._id }, { session });
        else {
          const { from, to, quantity, userId, branchId, description, unUsedCodes } = delivery;
          await histories.updateOne(
            { _id: delivery._id },
            {
              $set: {
                from,
                to,
                quantity,
                userId,
                branchId,
                description,
                unUsedCodes,
                stockId: lot._id,
                hasCounter: numbered(delivery),
              },
            },
            { session },
          );
        }
      }
      // Pin the inferred source before changing any balances. This also keeps
      // older quantity-only deliveries unambiguous after a later return.
      for (const row of ledger.rows) {
        if (!row.stockId && !(kind === 'transfers' && row === delivery)) {
          await histories.updateOne(
            { _id: row._id },
            {
              $set: { stockId: ledger.links.get(row)._id, hasCounter: numbered(row) },
            },
            { session },
          );
        }
      }
      const updated = await db
        .collection<WarehouseProduct>('products')
        .updateOne(
          { _id: product._id, archivedAt: null },
          { $set: { ...metadata, stock: ledger.lots }, $inc: { inventoryVersion: 1 } },
          { session },
        );
      if (!updated.matchedCount) throw new ConflictException(inventoryChanged);
      await db.collection('productcorrections').insertOne(
        {
          productId: product._id,
          kind,
          rowId,
          operation: removing ? 'delete' : 'edit',
          before,
          after: {
            stock: kind === 'stock' && removing ? null : lot,
            delivery: kind === 'transfers' && !removing ? delivery : null,
          },
          actorId: actor.id,
          date: new Date(),
          version: version + 1,
        },
        { session },
      );
    });
    return this.products.findById(id, 'category');
  }
}
