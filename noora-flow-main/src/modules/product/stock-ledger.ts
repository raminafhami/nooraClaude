import { BadRequestException } from '@nestjs/common';
import { Types } from 'mongoose';
import { IStock } from './schemas/product.schema';

export type Lot = IStock & { _id: Types.ObjectId };
export type Delivery = {
  _id: Types.ObjectId;
  productId: Types.ObjectId | string;
  stockId?: Types.ObjectId;
  userId?: Types.ObjectId | string;
  branchId?: Types.ObjectId | string;
  hasCounter?: boolean;
  quantity: number;
  from: number;
  to: number;
  unUsedCodes: number[];
  description?: string;
};

export function requireStock(ok: unknown, message: string): asserts ok {
  if (!ok) throw new BadRequestException(message);
}

export const serial = (lot: Lot) => lot.hasCounter !== false;
export const initial = (lot: Lot) =>
  serial(lot) ? lot.endIndex - lot.startIndex + 1 : lot.initialQuantity ?? lot.quantity;
export const numbered = (row: Delivery) =>
  row.hasCounter ?? (row.from !== 0 || row.to !== 0 || !!row.unUsedCodes?.length);

const inconsistent =
  'سوابق ورود و خروج این کالا با موجودی مطابقت ندارند. ابتدا سوابق انبار را بررسی کنید.';
const ambiguous = 'ردیف ورود مربوط به این خروج قدیمی به‌طور قطعی مشخص نیست.';

export function validRange(start: number, quantity: number) {
  requireStock(
    Number.isSafeInteger(start) &&
      start >= 0 &&
      Number.isSafeInteger(quantity) &&
      quantity > 0 &&
      Number.isSafeInteger(start + quantity),
    'شماره شروع یا تعداد معتبر نیست.',
  );
}

// Each delivery belongs to exactly one lot. Old transfers lacked a stockId.
// Resolve those by serial containment or by a unique remaining quantity deficit.
export function linkDeliveries(lots: Lot[], rows: Delivery[]) {
  const links = new Map<Delivery, Lot>();
  const deficits = new Map<Lot, number>();
  for (const lot of lots) {
    requireStock(Number.isSafeInteger(lot.quantity) && lot.quantity >= 0, inconsistent);
    if (serial(lot)) validRange(lot.startIndex, initial(lot));
    deficits.set(lot, initial(lot) - lot.quantity);
  }
  for (const row of [...rows].sort(
    (a, b) => Number(!!b.stockId) - Number(!!a.stockId) || b.quantity - a.quantity,
  )) {
    requireStock(Number.isSafeInteger(row.quantity) && row.quantity > 0, inconsistent);
    const matches = lots.filter((lot) => {
      if (row.stockId && String(lot._id) !== String(row.stockId)) return false;
      if (serial(lot) !== numbered(row)) return false;
      return serial(lot)
        ? row.from >= lot.startIndex && row.to <= lot.endIndex
        : deficits.get(lot) >= row.quantity;
    });
    requireStock(matches.length === 1, ambiguous);
    const lot = matches[0];
    deficits.set(lot, deficits.get(lot) - row.quantity);
    links.set(row, lot);
  }
  requireStock(
    [...deficits.values()].every((value) => value === 0),
    inconsistent,
  );
  return links;
}

export type Interval = { from: number; to: number };

// When a non-last transfer is returned, the free numbers are no longer a
// single suffix. Derive the gaps from the unchanged, still issued intervals.
export function freeRanges(lot: Lot, assigned: Delivery[]): Interval[] {
  const ranges: Interval[] = [];
  let cursor = lot.startIndex;
  for (const row of [...assigned].sort((a, b) => a.from - b.from)) {
    requireStock(
      Number.isSafeInteger(row.from) &&
        row.from >= cursor &&
        row.to === row.from + row.quantity - 1 &&
        row.to <= lot.endIndex,
      'بازه با خروج دیگری تداخل دارد یا شماره‌های تحویلی را پوشش نمی‌دهد.',
    );
    if (cursor < row.from) ranges.push({ from: cursor, to: row.from - 1 });
    cursor = row.to + 1;
  }
  if (cursor <= lot.endIndex) ranges.push({ from: cursor, to: lot.endIndex });
  return ranges;
}

export class StockLedger {
  readonly links: Map<Delivery, Lot>;
  constructor(readonly lots: Lot[], readonly rows: Delivery[], readonly consumed: Set<number>) {
    this.links = linkDeliveries(lots, rows);
    this.recalculate();
  }

  assigned(lot: Lot) {
    return this.rows.filter((row) => this.links.get(row) === lot);
  }

  recalculate() {
    const numberedLots = this.lots.filter(serial).sort((a, b) => a.startIndex - b.startIndex);
    for (const [i, lot] of numberedLots.entries()) {
      validRange(lot.startIndex, initial(lot));
      requireStock(
        !i || lot.startIndex > numberedLots[i - 1].endIndex,
        'بازه شماره‌ها با یک ورودی دیگر تداخل دارد.',
      );
    }
    for (const lot of this.lots) {
      const deliveries = this.assigned(lot);
      lot.initialQuantity = initial(lot);
      lot.quantity = lot.initialQuantity - deliveries.reduce((sum, row) => sum + row.quantity, 0);
      requireStock(
        Number.isSafeInteger(lot.quantity) && lot.quantity >= 0,
        'مقدار ورودی نمی‌تواند کمتر از مجموع خروج‌های آن باشد.',
      );
      if (serial(lot)) {
        const free = freeRanges(lot, deliveries);
        lot.counter = free[0]?.from ?? lot.endIndex + 1;
      }
    }
    requireStock(
      Number.isSafeInteger(this.lots.reduce((sum, lot) => sum + lot.quantity, 0)),
      'موجودی کل معتبر نیست.',
    );
    const freeCodes = new Map<Delivery, Set<number>>();
    for (const code of this.consumed) {
      const assigned = this.rows.find((row) => numbered(row) && row.from <= code && row.to >= code);
      if (assigned && !freeCodes.has(assigned)) freeCodes.set(assigned, new Set(assigned.unUsedCodes));
      requireStock(
        assigned && !freeCodes.get(assigned).has(code),
        'شماره مصرف‌شده در نمونه‌برداری قابل بازگشت به موجودی نیست.',
      );
    }
  }

  editLot(lot: Lot, quantity: number, startIndex?: number, unit?: string) {
    const assigned = this.assigned(lot);
    requireStock(Number.isSafeInteger(quantity) && quantity >= 0, 'مقدار ورودی نامعتبر است.');
    if (serial(lot)) {
      requireStock(quantity > 0, 'برای صفر کردن یک بازه بدون خروج، از حذف ردیف ورود استفاده کنید.');
      const start = startIndex ?? lot.startIndex;
      validRange(start, quantity);
      lot.startIndex = start;
      lot.endIndex = start + quantity - 1;
    } else if (unit != null && unit.trim() !== (lot.unit ?? '')) {
      requireStock(!assigned.length, 'واحد ورودی دارای خروج قابل تغییر نیست.');
      requireStock(unit.trim(), 'واحد کالا را وارد کنید.');
      lot.unit = unit.trim();
    }
    lot.initialQuantity = quantity;
    this.recalculate();
  }

  removeLot(lot: Lot) {
    requireStock(
      !this.assigned(lot).length,
      'این ردیف ورود دارای خروج است. ابتدا خروج‌های مربوط را اصلاح کنید.',
    );
    this.lots.splice(this.lots.indexOf(lot), 1);
    this.recalculate();
  }

  editDelivery(
    row: Delivery,
    change?: { quantity: number; startIndex?: number; userId?: string; description?: string },
  ) {
    const lot = this.links.get(row);
    const reassign = !!change?.userId && change.userId !== String(row.userId);
    if (serial(lot)) {
      const unused = new Set(row.unUsedCodes ?? []);
      requireStock(
        unused.size === (row.unUsedCodes ?? []).length &&
          [...unused].every((x) => Number.isSafeInteger(x) && x >= row.from && x <= row.to),
        inconsistent,
      );
      const used = row.quantity - unused.size;
      requireStock(
        !used || (change && !reassign),
        'این خروج شماره مصرف‌شده دارد و قابل حذف یا تغییر تحویل‌گیرنده نیست. فقط بخش مصرف‌نشده را اصلاح کنید.',
      );
      if (change) {
        const start = change.startIndex ?? row.from;
        validRange(start, change.quantity);
        const end = start + change.quantity - 1;
        requireStock(
          start >= lot.startIndex && end <= lot.endIndex,
          'بازه خروج باید در همان ردیف ورود باشد.',
        );
        requireStock(change.quantity <= 1_000_000, 'تعداد سریال‌های یک خروج بیش از حد مجاز است.');
        requireStock(
          !row.branchId || reassign || (start >= row.from && end <= row.to),
          'سریال جدید را فقط می‌توان به پرسنل تحویل داد.',
        );
        const retained: number[] = [];
        for (let code = start; code <= end; code++) {
          if (code < row.from || code > row.to || unused.has(code)) retained.push(code);
        }
        requireStock(
          change.quantity - retained.length === used,
          'بازه جدید باید تمام شماره‌های مصرف‌شده این خروج را حفظ کند.',
        );
        row.from = start;
        row.to = end;
        row.unUsedCodes = retained;
      }
    }
    if (!change) this.rows.splice(this.rows.indexOf(row), 1);
    else {
      requireStock(
        Number.isSafeInteger(change.quantity) && change.quantity > 0,
        'تعداد خروج باید عدد صحیح مثبت باشد.',
      );
      requireStock(
        !row.branchId || reassign || change.quantity <= row.quantity,
        'افزایش تحویل به گروه مجاز نیست. یک نفر از پرسنل را انتخاب کنید.',
      );
      if (reassign) {
        row.userId = new Types.ObjectId(change.userId);
        row.branchId = null;
      }
      row.quantity = change.quantity;
      if (change.description != null) row.description = change.description.trim();
    }
    this.recalculate();
  }
}
