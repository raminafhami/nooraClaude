/**
 * Live evidence when Qazvin sampler is preselected but form/seal selects are empty.
 *
 * PhasePage:
 *   GET /products  (name aliases for فرم نمونه برداری / پلمپ برچسبی / پلمپ تسمه ای)
 *   GET /products/history/list-product/:productId/:assigneeId
 *     assigneeId = SamplerId = users._id (JWT id / getInspectors user.id)
 *
 * Warehouse خروج به پرسنل writes producthistories:
 *   { productId, userId: <users._id>, branchId: null, unUsedCodes: [serials], ... }
 * There is NO history.type of form/seal/label/strap.
 *
 * Usage inside noora-mongo (set SAMPLER_USER_ID first):
 *   mongo --quiet ... noora_flow /tmp/qazvin-assignee-codes-diagnostic.js
 */
var SAMPLER_USER_ID = typeof SAMPLER_USER_ID === 'string' ? SAMPLER_USER_ID : '';

function oidOrString(id) {
  var ids = [id];
  if (id && id.length === 24) {
    try {
      ids.unshift(ObjectId(id));
    } catch (e) {}
  }
  return ids;
}

var names = [
  'فرم نمونه برداری',
  'فرم نمونه‌برداری',
  'پلمپ برچسبی',
  'پلمپ تسمه ای',
  'پلمپ تسمه‌ای',
];

var products = db.products
  .find({
    $or: [
      { name: { $in: names } },
      { name: { $regex: 'فرم نمونه' } },
      { name: { $regex: 'پلمپ برچسب' } },
      { name: { $regex: 'پلمپ تسمه' } },
    ],
  })
  .toArray();

print('products:');
products.forEach(function (p) {
  printjson({ id: p._id, name: p.name });
});

if (!SAMPLER_USER_ID) {
  print('Set SAMPLER_USER_ID to the preselected SamplerId (users._id / JWT id).');
  quit();
}

var brokenExpr = function (productId, assigneeId) {
  return {
    $expr: {
      $and: [
        {
          $eq: [
            {
              $convert: {
                input: '$productId',
                to: 'string',
                onNull: '',
                onError: '',
              },
            },
            productId,
          ],
        },
        {
          $eq: [
            {
              $convert: {
                input: '$userId',
                to: 'string',
                onNull: '',
                onError: '',
              },
            },
            assigneeId,
          ],
        },
      ],
    },
  };
};

var nativeIn = function (productId, assigneeId) {
  return {
    productId: { $in: oidOrString(productId) },
    userId: { $in: oidOrString(assigneeId) },
  };
};

products.forEach(function (p) {
  var pid = '' + p._id;
  var exprRows = db.producthistories.find(brokenExpr(pid, SAMPLER_USER_ID)).toArray();
  var inRows = db.producthistories.find(nativeIn(pid, SAMPLER_USER_ID)).toArray();
  var exprCodes = [];
  exprRows.forEach(function (h) {
    exprCodes = exprCodes.concat(h.unUsedCodes || []);
  });
  var inCodes = [];
  inRows.forEach(function (h) {
    inCodes = inCodes.concat(h.unUsedCodes || []);
  });
  printjson({
    product: p.name,
    productId: pid,
    assigneeId: SAMPLER_USER_ID,
    exprCount: exprRows.length,
    exprCodes: exprCodes,
    inCount: inRows.length,
    inCodes: inCodes,
    sampleRow: inRows[0]
      ? {
          userId: inRows[0].userId,
          branchId: inRows[0].branchId,
          unUsedCodes: inRows[0].unUsedCodes,
          hasTypeField: inRows[0].type !== undefined,
        }
      : null,
  });
});
