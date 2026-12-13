/**
 * Keep in sync with
 * noora_frontend-develop/src/features/inspection/flows/qazvin-sampling/data/warehouseProducts.ts
 * Run: node --test src/modules/product/qazvin-warehouse-names.test.mjs
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

const FORM_PRODUCT_NAME = 'فرم نمونه برداری';
const SEAL_PRODUCT_BY_TYPE = {
  label: 'پلمپ برچسبی',
  strap: 'پلمپ تسمه ای',
};
const WAREHOUSE_PRODUCT_ALIASES = {
  [FORM_PRODUCT_NAME]: ['فرم نمونه برداری', 'فرم نمونه‌برداری'],
  'پلمپ برچسبی': ['پلمپ برچسبی'],
  'پلمپ تسمه ای': ['پلمپ تسمه ای', 'پلمپ تسمه‌ای'],
};

function normalizeWarehouseProductName(name) {
  return String(name || '')
    .replace(/\u200c/g, ' ')
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\s+/g, ' ')
    .trim();
}

function warehouseProductNameMatches(rowName, canonical) {
  const row = normalizeWarehouseProductName(rowName || '');
  if (!row) return false;
  const aliases = WAREHOUSE_PRODUCT_ALIASES[canonical] || [canonical];
  const wanted = new Set(
    [canonical, ...aliases].map((name) => normalizeWarehouseProductName(name)),
  );
  return wanted.has(row);
}

describe('Qazvin warehouse product names vs sealType', () => {
  it('maps form/label/strap to product names, not history.type', () => {
    assert.equal(SEAL_PRODUCT_BY_TYPE.label, 'پلمپ برچسبی');
    assert.equal(SEAL_PRODUCT_BY_TYPE.strap, 'پلمپ تسمه ای');
    assert.equal(FORM_PRODUCT_NAME, 'فرم نمونه برداری');
  });

  it('matches ZWNJ strap/form aliases used in live catalogs', () => {
    assert.equal(
      warehouseProductNameMatches('پلمپ تسمه‌ای', 'پلمپ تسمه ای'),
      true,
    );
    assert.equal(
      warehouseProductNameMatches('فرم نمونه‌برداری', FORM_PRODUCT_NAME),
      true,
    );
    assert.equal(
      warehouseProductNameMatches('پلمپ برچسبی', 'پلمپ برچسبی'),
      true,
    );
  });

  it('does not match a different product', () => {
    assert.equal(
      warehouseProductNameMatches('پلمپ برچسبی', 'پلمپ تسمه ای'),
      false,
    );
  });
});
