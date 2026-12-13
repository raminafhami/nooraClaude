/**
 * Unused serials issued to a personnel user (warehouse خروج → پرسنل).
 *
 * Do **not** look these up with Mongoose `find({ $expr: $eq/$convert/$toString })`.
 * Mongoose 6.4+/7 casts `$expr` comparison values to the schema type, so:
 *   $convert/$toString(userId) → hex string
 *   assigneeId (24-hex)        → ObjectId
 *   $eq(string, ObjectId)      → never matches
 * That is why PR #20/#24 still returned empty lists on live after deploy.
 *
 * Native-driver `$in` with both ObjectId and string skips that cast and
 * still matches mixed storage (ObjectId from schema writes, leftover strings).
 * Null `userId` (خروج به شعبه) simply does not match.
 */

export type MixedMongoId = unknown;

export function buildAssigneeProductCodesFilter(
  productId: string,
  assigneeId: string,
  toObjectId: (id: string) => MixedMongoId,
) {
  return {
    productId: { $in: [toObjectId(productId), productId] },
    userId: { $in: [toObjectId(assigneeId), assigneeId] },
  };
}

export function collectUnusedCodes(
  histories: Array<{ unUsedCodes?: number[] | null }>,
): number[] {
  return histories.reduce((codes, history) => {
    if (history.unUsedCodes?.length) {
      return codes.concat(history.unUsedCodes);
    }
    return codes;
  }, [] as number[]);
}
