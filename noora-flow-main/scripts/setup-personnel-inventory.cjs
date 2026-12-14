/**
 * Run from the backend directory against the target replica-set DB.
 * Default: read-only dry run. To apply, pass --apply after reviewing the output.
 * CENTRAL_BRANCH_ID optionally adopts an existing central branch.
 * OPERATIONAL_PRODUCT_KEYS maps existing product IDs to approved permanent keys.
 * Canonical Qazvin keys: sampling-form, label-seal, strap-seal.
 * Historic group/branch transfers, customer accounts and explicit branches are preserved.
 */
const mongoose = require('mongoose');

const CENTRAL_KEY = 'central';
const CATEGORY_KEY = 'operational-inspection';
const CATEGORY_TITLE = 'بازرسی عملیاتی';
const PRODUCT_KEY = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const apply = process.argv.includes('--apply');

function id(value) {
  if (!/^[a-f\d]{24}$/i.test(value ?? ''))
    throw new Error('Expected a MongoDB ObjectId.');
  return new mongoose.Types.ObjectId(value);
}

async function main() {
  if (!process.env.MONGO_URI)
    throw new Error('Set MONGO_URI for the target database.');
  const supplied = JSON.parse(process.env.OPERATIONAL_PRODUCT_KEYS || '{}');
  if (
    supplied === null ||
    typeof supplied !== 'object' ||
    Array.isArray(supplied)
  ) {
    throw new Error(
      'OPERATIONAL_PRODUCT_KEYS must map existing product IDs to stable keys.',
    );
  }
  for (const [productId, key] of Object.entries(supplied)) {
    id(productId);
    if (typeof key !== 'string' || !PRODUCT_KEY.test(key))
      throw new Error(`Invalid key for ${productId}`);
  }
  const connection = await mongoose
    .createConnection(process.env.MONGO_URI, {
      dbName: process.env.MONGO_DATABASE || 'noora_flow',
    })
    .asPromise();
  try {
    const groups = connection.collection('usergroups');
    const categories = connection.collection('productcategories');
    const products = connection.collection('products');
    const users = connection.collection('users');

    const targets = await groups
      .find({
        type: 'branch',
        $or: [{ name: CENTRAL_KEY }, { 'metadata.isCentralBranch': true }],
      })
      .limit(2)
      .toArray();
    const requestedCentral = process.env.CENTRAL_BRANCH_ID
      ? await groups.findOne({
          _id: id(process.env.CENTRAL_BRANCH_ID),
          type: 'branch',
        })
      : null;
    if (process.env.CENTRAL_BRANCH_ID && !requestedCentral)
      throw new Error('Central branch ID was not found.');
    if (
      targets.length > 1 ||
      (requestedCentral &&
        targets[0] &&
        !requestedCentral._id.equals(targets[0]._id))
    ) {
      throw new Error(
        'More than one branch would be central. Resolve the existing central mapping first.',
      );
    }
    const central = requestedCentral || targets[0] || null;
    if (
      !central &&
      (await groups.findOne({ type: 'branch', title: /مرکز|دفتر مرکزی/ }))
    ) {
      throw new Error(
        'A potential central branch already exists. Set CENTRAL_BRANCH_ID explicitly.',
      );
    }

    const categoryMatches = await categories
      .find({
        $or: [{ key: CATEGORY_KEY }, { name: CATEGORY_TITLE }],
      })
      .limit(2)
      .toArray();
    if (categoryMatches.length > 1)
      throw new Error(
        'Multiple operational categories found. Resolve duplicates first.',
      );
    const category = categoryMatches[0];
    const items = category
      ? await products.find({ categoryId: category._id }).toArray()
      : [];
    const mappings = new Map();
    const missing = [];
    for (const product of items) {
      const productId = String(product._id);
      const requested = supplied[productId];
      if (
        requested &&
        product.operationalKey &&
        requested !== product.operationalKey
      ) {
        throw new Error(`Cannot change the existing key for ${productId}.`);
      }
      const key = product.operationalKey || requested;
      if (!key) {
        missing.push({ productId, name: product.name });
        continue;
      }
      if (!PRODUCT_KEY.test(key) || mappings.has(key))
        throw new Error(`Duplicate or invalid product key: ${key}`);
      mappings.set(key, product);
    }
    for (const productId of Object.keys(supplied)) {
      if (!items.some((product) => String(product._id) === productId)) {
        throw new Error(
          `The supplied product ${productId} is outside the operational category.`,
        );
      }
    }
    const personnelWithoutBranch = {
      type: { $in: ['personnel', 'regular'] },
      branchId: null,
    };
    console.log(
      JSON.stringify(
        {
          mode: apply ? 'apply' : 'dry-run',
          centralBranch: central
            ? String(central._id)
            : 'will create central branch',
          personnelWithoutBranch: await users.countDocuments(
            personnelWithoutBranch,
          ),
          missingProductKeys: missing,
          acceptedProductKeys: [...mappings.keys()],
        },
        null,
        2,
      ),
    );
    if (!apply) return;
    if (missing.length)
      throw new Error('Resolve unmapped operational products before applying.');

    await products.createIndex(
      { operationalKey: 1 },
      { unique: true, partialFilterExpression: { operationalKey: { $type: 'string' } } },
    );
    await categories.createIndex(
      { key: 1 },
      { unique: true, partialFilterExpression: { key: { $type: 'string' } } },
    );
    await connection.transaction(async (session) => {
      let branchId = central?._id;
      if (central) {
        if (central.name !== CENTRAL_KEY) {
          await groups.updateOne(
            { _id: branchId },
            {
              $set: {
                metadata: {
                  ...(central.metadata || {}),
                  isCentralBranch: true,
                },
              },
            },
            { session },
          );
        }
      } else {
        const result = await groups.findOneAndUpdate(
          { name: CENTRAL_KEY, type: 'branch' },
          {
            $setOnInsert: {
              title: 'شعبه مرکزی',
              parentId: null,
              labels: [],
              permissions: [],
            },
          },
          { session, upsert: true, returnDocument: 'after' },
        );
        branchId = result.value._id;
      }
      if (category) {
        await categories.updateOne(
          { _id: category._id },
          { $set: { key: CATEGORY_KEY } },
          { session },
        );
      } else {
        await categories.updateOne(
          { key: CATEGORY_KEY },
          { $setOnInsert: { name: CATEGORY_TITLE } },
          { session, upsert: true },
        );
      }
      for (const [key, product] of mappings) {
        if (!product.operationalKey) {
          const result = await products.updateOne(
            {
              _id: product._id,
              operationalKey: null,
              categoryId: category._id,
            },
            {
              $set: { operationalKey: key },
            },
            { session },
          );
          if (!result.matchedCount)
            throw new Error(
              'Product mapping changed during migration. Retry dry-run.',
            );
        }
      }
      await users.updateMany(
        personnelWithoutBranch,
        { $set: { branchId } },
        { session },
      );
    });
    console.log('Personnel inventory setup applied.');
  } finally {
    await connection.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
