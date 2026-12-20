const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const { Types } = require('mongoose');

function load(file) {
  const source = fs.readFileSync(path.join(__dirname, file + '.ts'), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      experimentalDecorators: true,
    },
  });
  const exports = {};
  const imports = (name) =>
    name.startsWith('./') ? load(name) : require(name);
  new Function('require', 'exports', outputText)(imports, exports);
  return exports;
}

const { SamplingInventoryService } = load('sampling-inventory.service');
const samplerId = '100000000000000000000001';
const formId = new Types.ObjectId('200000000000000000000001');
const sealId = new Types.ObjectId('200000000000000000000002');

test('Qazvin uses stable keys for the form and both seal variants', () => {
  const service = new SamplingInventoryService();
  assert.deepEqual(
    service.prepare(
      'QazvinSampling',
      'QazvinSamplingForm',
      {},
      {
        CaseType: 'official',
        SamplerId: samplerId,
        FormCode: '10',
        GoodsRows: [
          {
            sealType: 'label',
            seals: [
              { seal: '11' },
              { sealType: 'strap', seal: '11' },
              { sealType: 'label', seal: '13' },
            ],
          },
          { sealType: 'strap', seal: '12' },
        ],
      },
    ),
    {
      samplerId,
      claims: [
        { key: 'sampling-form', code: 10 },
        { key: 'label-seal', code: 11 },
        { key: 'strap-seal', code: 11 },
        { key: 'label-seal', code: 13 },
        { key: 'strap-seal', code: 12 },
      ],
    },
  );
});

test('the legacy inspector uses the saved sampler and includes productive control samples', () => {
  const service = new SamplingInventoryService();
  const submitted = {
    SamplerId: 'different',
    InspectorStatus: 'finish',
    ProductsData: [
      {
        PackingType: [{ productId: String(formId), codes: ['10'] }],
        ControlSample: [[{ productId: String(sealId), codes: ['11'] }]],
      },
    ],
  };
  assert.deepEqual(
    service.prepare(
      'ProductiveSampling',
      'InspectorForm',
      { SamplerId: samplerId },
      submitted,
    ),
    {
      samplerId,
      claims: [
        { productId: String(formId), code: 10 },
        { productId: String(sealId), code: 11 },
      ],
    },
  );
  assert.equal(
    service.prepare(
      'ProductiveSampling',
      'InspectorForm',
      {},
      { ...submitted, InspectorStatus: 'return' },
    ),
    undefined,
  );
  assert.equal(
    service.prepare('Inspection_Case_IC', 'InspectorForm', {}, submitted),
    undefined,
  );
});

function fixture() {
  const saved = new Set([`${formId}:10`, `${sealId}:11`]);
  const ledger = new Set();
  const session = { pending: new Set(saved), ledger: new Set() };
  const db = {
    async transaction(work) {
      session.pending = new Set(saved);
      session.ledger = new Set(ledger);
      await work(session);
      saved.clear();
      for (const item of session.pending) saved.add(item);
      for (const item of session.ledger) ledger.add(item);
    },
    collection(name) {
      assert.equal(name, 'samplinginventoryconsumptions');
      return {
        insertOne: async (doc, opts) => {
          assert.equal(opts.session, session);
          opts.session.ledger.add(doc._id);
        },
      };
    },
  };
  const histories = {
    model: {
      db,
      collection: {
        async updateOne(filter, update, options) {
          assert.equal(options.session, session);
          assert.equal(filter.userId.$in[1], samplerId);
          assert.equal(update.$pull.unUsedCodes, filter.unUsedCodes);
          return {
            modifiedCount: Number(
              session.pending.delete(
                `${filter.productId.$in[1]}:${filter.unUsedCodes}`,
              ),
            ),
          };
        },
      },
    },
  };
  const service = new SamplingInventoryService({}, histories);
  service.assertSamplerAccess = async (_actor, id) =>
    assert.equal(id, samplerId);
  service.listProducts = async (s) => {
    assert.equal(s, session);
    return [
      { _id: formId, operationalKey: 'sampling-form' },
      { _id: sealId, operationalKey: 'label-seal' },
    ];
  };
  return { service, saved, ledger, session };
}

test('serial and stage writes share a transaction; a failed stage or unavailable serial rolls back', async () => {
  const { service, saved, ledger, session } = fixture();
  const input = {
    taskId: 'task-one',
    samplerId,
    claims: [
      { key: 'sampling-form', code: 10 },
      { key: 'label-seal', code: 11 },
    ],
  };
  await assert.rejects(
    service.complete({}, input, async (s) => {
      assert.equal(s, session);
      return null;
    }),
    { status: 409 },
  );
  assert.equal(saved.size, 2);
  assert.equal(ledger.size, 0);

  await assert.rejects(
    service.complete(
      {},
      {
        ...input,
        claims: [input.claims[0], { key: 'label-seal', code: 999 }],
      },
      async () => assert.fail('unavailable serial cannot complete stage'),
    ),
    { status: 409 },
  );
  assert.equal(saved.size, 2);

  assert.equal(
    await service.complete({}, input, async (s) => {
      assert.equal(s, session);
      return 'completed';
    }),
    'completed',
  );
  assert.equal(saved.size, 0);
  assert.equal(ledger.size, 2);
  await assert.rejects(
    service.complete({}, input, async () =>
      assert.fail('consumed serial cannot complete stage'),
    ),
    { status: 409 },
  );
});

test('Qazvin prints all typed seals in every goods row but issues a single claim per serial', () => {
  const ejs = require('ejs');
  const template = fs.readFileSync(path.resolve(__dirname,
    '../../../assets/templates/inspection/sampling/qazvin/ReportV2.html'), 'utf8');
  const process = fs.readFileSync(path.resolve(__dirname, '../../../../bpmn/qazvin-sampling.bpmn'), 'utf8');
  const fields = Object.fromEntries([...process.matchAll(/formField id="([^"]+)"/g)].map(m => [m[1], '']));
  const data = {
    ...fields, CaseType: 'unofficial', FormCode: '10', SamplerId: samplerId,
    CustomsTariffNos: ['96190000'], caseNo: 'QA',
    Seals: [{sealType: 'strap', seal:'1254'}, {sealType:'label', seal:'3456'}],
    GoodsRows: ['A','B','C'].map(description => ({description})),
  };
  const render = () => ejs.render(template, data);
  const html = render();
  const rows = html.split('<table class="goods">')[1].split('</tbody>')[0].split('<tbody>')[1].split('</tr>');
  for (const row of rows.slice(0,3)) {
    const cells = [...row.matchAll(/<td[^>]*>(.*?)<\/td>/gs)];
    assert.match(cells[5][1], /تسمه‌ای-1254/);
    assert.match(cells[5][1], /برچسبی-3456/);
  }
  assert.doesNotMatch(rows[3], /1254|3456/);
  const service = new SamplingInventoryService();
  const prepare = () => service.prepare('QazvinSampling', 'QazvinSamplingForm', {}, data);
  assert.deepEqual(prepare().claims, [
    {key:'sampling-form',code:10},{key:'strap-seal',code:1254},{key:'label-seal',code:3456},
  ]);
  data.Seals.pop();
  assert.equal(prepare().claims.length, 2);
  assert.equal(render().split('تسمه‌ای-1254').length - 1, 3);
  data.Seals = [];
  assert.throws(prepare, /پلمپ/);
  delete data.Seals;
  data.GoodsRows[0].seals = [{sealType:'label',seal:'77'}];
  assert.equal(render().split('برچسبی-77').length - 1, 1);
});

test('one file seal and a form leave stock once for three products, including on retry', async () => {
  const { service, saved, ledger } = fixture();
  const input = {
    ...service.prepare('QazvinSampling','QazvinSamplingForm',{},{
      CaseType: 'official', SamplerId:samplerId,FormCode:'10',
      Seals:[{sealType:'label',seal:'11'}], GoodsRows:[{},{},{}],
    }),
    taskId: 'qazvin-file',
  };
  await service.complete({}, input, async () => true);
  assert.equal(saved.size, 0);
  assert.equal(ledger.size, 2);
  await assert.rejects(service.complete({}, input, async () => true), {status:409});
  assert.equal(ledger.size, 2);
});
