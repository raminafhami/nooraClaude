/**
 * Keep helpers in sync with product-history.query.ts
 * Run: node --test src/modules/product/product-history.query.test.mjs src/modules/product/qazvin-warehouse-names.test.mjs
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

function buildAssigneeProductCodesFilter(productId, assigneeId, toObjectId) {
  return {
    productId: { $in: [toObjectId(productId), productId] },
    userId: { $in: [toObjectId(assigneeId), assigneeId] },
  };
}

function collectUnusedCodes(histories) {
  return histories.reduce((codes, history) => {
    if (history.unUsedCodes?.length) {
      return codes.concat(history.unUsedCodes);
    }
    return codes;
  }, []);
}

const PRODUCT_ID = '64b0aaaaaaaaaaaaaaaaaaaa';
const ASSIGNEE_ID = '64b0bbbbbbbbbbbbbbbbbbbb';

function fakeOid(id) {
  return { $oid: id };
}

describe('buildAssigneeProductCodesFilter', () => {
  it('matches productId and userId as ObjectId or string (no $expr)', () => {
    const filter = buildAssigneeProductCodesFilter(
      PRODUCT_ID,
      ASSIGNEE_ID,
      fakeOid,
    );

    assert.equal(Object.prototype.hasOwnProperty.call(filter, '$expr'), false);
    assert.deepEqual(filter.productId.$in, [{ $oid: PRODUCT_ID }, PRODUCT_ID]);
    assert.deepEqual(filter.userId.$in, [{ $oid: ASSIGNEE_ID }, ASSIGNEE_ID]);
  });

  it('does not equal-compare a converted string to a cast ObjectId', () => {
    const filter = buildAssigneeProductCodesFilter(
      PRODUCT_ID,
      ASSIGNEE_ID,
      fakeOid,
    );
    const userClause = JSON.stringify(filter.userId);
    assert.equal(/\$convert|\$toString|\$eq/.test(userClause), false);
    assert.equal(filter.userId.$in.length, 2);
  });

  it('native $in matches ObjectId userId rows that mongoose-cast $expr would miss', () => {
    const storedUserId = fakeOid(ASSIGNEE_ID);
    const convertedField = ASSIGNEE_ID;
    const mongooseCastRhs = fakeOid(ASSIGNEE_ID);
    assert.notEqual(convertedField, mongooseCastRhs);

    const filter = buildAssigneeProductCodesFilter(
      PRODUCT_ID,
      ASSIGNEE_ID,
      fakeOid,
    );
    const matches = filter.userId.$in.some(
      (value) => value === ASSIGNEE_ID || value?.$oid === storedUserId.$oid,
    );
    assert.equal(matches, true);
  });
});

describe('collectUnusedCodes', () => {
  it('concatenates unused serials and skips empty/null rows', () => {
    const codes = collectUnusedCodes([
      { unUsedCodes: [1000, 1001] },
      { unUsedCodes: [] },
      { unUsedCodes: null },
      {},
      { unUsedCodes: [2000] },
    ]);
    assert.deepEqual(codes, [1000, 1001, 2000]);
  });

  it('returns [] when the sampler has no personnel history', () => {
    assert.deepEqual(collectUnusedCodes([]), []);
  });
});

describe('preselected sampler empty-select query', () => {
  it('GET list-product filter is userId+$in, not history.type form/seal', async () => {
    const filter = buildAssigneeProductCodesFilter(
      PRODUCT_ID,
      ASSIGNEE_ID,
      fakeOid,
    );
    const docs = [
      {
        productId: fakeOid(PRODUCT_ID),
        userId: fakeOid(ASSIGNEE_ID),
        unUsedCodes: [1000, 1001],
      },
      {
        productId: fakeOid(PRODUCT_ID),
        userId: null,
        unUsedCodes: [9],
      },
    ];
    const collection = {
      find(query) {
        assert.deepEqual(query, filter);
        assert.equal('type' in query, false);
        return {
          async toArray() {
            return docs.filter((row) => row.userId && row.userId.$oid === ASSIGNEE_ID);
          },
        };
      },
    };

    const histories = await collection.find(filter).toArray();
    assert.deepEqual(collectUnusedCodes(histories), [1000, 1001]);
  });
});
