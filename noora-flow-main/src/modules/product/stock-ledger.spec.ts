import { Types } from 'mongoose';
import { Delivery, freeRanges, Lot, StockLedger } from './stock-ledger';

const oid = () => new Types.ObjectId();
const anonymousLot = (quantity: number, initialQuantity: number): Lot => ({
  _id: oid(),
  quantity,
  initialQuantity,
  hasCounter: false,
  startIndex: 0,
  endIndex: 0,
  counter: 0,
  unit: 'عدد',
});
function delivery(from: number, to: number, used: number[] = []): Delivery {
  const quantity = to - from + 1;
  return {
    _id: oid(),
    productId: oid(),
    userId: oid(),
    from,
    to,
    quantity,
    unUsedCodes: Array.from({ length: quantity }, (_, i) => from + i).filter((i) => !used.includes(i)),
  };
}
function fixture(used: number[] = []) {
  const lot: Lot = { _id: oid(), startIndex: 1, endIndex: 30, quantity: 10, counter: 21 };
  const first = delivery(1, 10, used);
  const next = delivery(11, 20);
  return { lot, first, next, ledger: new StockLedger([lot], [first, next], new Set(used)) };
}

describe('warehouse corrections', () => {
  it('can return a middle interval without shifting the other assignee', () => {
    const { lot, first, next, ledger } = fixture();
    const previous = JSON.stringify(next);
    ledger.editDelivery(first);
    expect(lot.quantity).toBe(20);
    expect(lot.counter).toBe(1);
    expect(freeRanges(lot, ledger.assigned(lot))).toEqual([
      { from: 1, to: 10 },
      { from: 21, to: 30 },
    ]);
    expect(JSON.stringify(next)).toBe(previous);
  });
  it('resizes a partially consumed interval, preserving consumed serials', () => {
    const { lot, first, ledger } = fixture([3, 5]);
    ledger.editDelivery(first, { startIndex: 2, quantity: 5 });
    expect(first.unUsedCodes).toEqual([2, 4, 6]);
    expect(lot.quantity).toBe(15);
    expect(() => ledger.editDelivery(first, { startIndex: 2, quantity: 2 })).toThrow(/مصرف/);
    expect(() => ledger.editDelivery(first, { quantity: 5, userId: String(oid()) })).toThrow(/مصرف/);
    expect(() => ledger.editDelivery(first)).toThrow(/مصرف/);
  });
  it('also protects missing codes in historical rows before the consumption log', () => {
    const { first, ledger } = fixture();
    first.unUsedCodes.shift();
    expect(() => ledger.editDelivery(first)).toThrow(/مصرف/);
  });
  it('never allows a range to expose a consumed code without its original row', () => {
    const { lot, first, next } = fixture();
    expect(() => new StockLedger([lot], [first, next], new Set([23]))).toThrow(/مصرف/);
  });
  it('permits a different recipient only for an unused interval', () => {
    const { first, ledger } = fixture();
    const who = oid();
    ledger.editDelivery(first, { quantity: 8, userId: String(who) });
    expect(first.userId).toEqual(who);
    expect(first.unUsedCodes).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
  it('blocks overlap between assignees and deletion of a linked lot', () => {
    const { lot, first, ledger } = fixture();
    expect(() => ledger.removeLot(lot)).toThrow(/خروج/);
    expect(() => ledger.editDelivery(first, { quantity: 11 })).toThrow(/تداخل/);
  });
  it('keeps the assigned part of a lot while changing inbound quantity', () => {
    const { lot, ledger } = fixture();
    ledger.editLot(lot, 25);
    expect(lot.quantity).toBe(5);
    expect(lot.endIndex).toBe(25);
    expect(() => ledger.editLot(lot, 18)).toThrow(/خروج/);
  });
  it('prevents overlapping inward ranges and supports removal of unused stock', () => {
    const { lot, first, next } = fixture();
    const extra: Lot = { _id: oid(), startIndex: 40, endIndex: 49, counter: 40, quantity: 10 };
    const ledger = new StockLedger([lot, extra], [first, next], new Set());
    ledger.editLot(extra, 8, 35);
    expect(extra.counter).toBe(35);
    ledger.removeLot(extra);
    expect(ledger.lots).toEqual([lot]);
    ledger.lots.push(extra);
    expect(() => ledger.editLot(lot, 36)).toThrow(/تداخل/);
  });
  it('matches old quantity-only deliveries to the single depleted lot', () => {
    const a = anonymousLot(0, 20),
      b = anonymousLot(20, 20);
    const row = { ...delivery(1, 20), from: 0, to: 0, unUsedCodes: [] };
    const ledger = new StockLedger([a, b], [row], new Set());
    ledger.editDelivery(row, { quantity: 5 });
    expect(a.quantity).toBe(15);
    expect(b.quantity).toBe(20);
    ledger.editDelivery(row);
    expect(a.quantity).toBe(20);
  });
  it('will not guess between indistinguishable legacy receipts', () => {
    const a = anonymousLot(0, 10),
      b = anonymousLot(0, 10);
    const row = { ...delivery(1, 10), from: 0, to: 0, unUsedCodes: [] };
    expect(() => new StockLedger([a, b], [row, { ...row }], new Set())).toThrow(/قدیمی/);
    const ledger = new StockLedger(
      [a, b],
      [
        { ...row, stockId: a._id },
        { ...row, stockId: b._id },
      ],
      new Set(),
    );
    ledger.editDelivery(ledger.rows[1]);
    expect(a.quantity).toBe(0);
    expect(b.quantity).toBe(10);
  });
});
