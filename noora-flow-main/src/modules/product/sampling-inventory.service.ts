import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ClientSession, Types, isValidObjectId } from 'mongoose';
import { ActiveUserData } from '../iam/authentication/interfaces/active-user-data.interface';
import {
  OPERATIONAL_CATEGORY_KEY,
  OPERATIONAL_CATEGORY_NAME,
  OPERATIONAL_PRODUCT_ROLES,
  SAMPLING_FORM_KEY,
  SEAL_KEYS,
} from './operational-inventory.constants';
import { buildAssigneeProductCodesFilter } from './product-history.query';
import { ProductHistoryRepositoryImpl } from './repository/product-history.repository';
import { ProductService } from './product.service';

type Claim = { key?: string; productId?: string; code: number };
type SampleData = Record<string, any>;
const SAMPLING_PROCESSES = new Set([
  'QazvinSampling',
  'CustomsSampling',
  'ProductiveSampling',
  'ImamSampling',
  'BoushehrSampling',
  'BandarAbbasSampling',
]);
const SAMPLING_SUPERVISORS = [
  'branch-admin',
  'branch-manager',
  'sampling-officer',
  'system-admin',
];

@Injectable()
export class SamplingInventoryService {
  constructor(
    private readonly products: ProductService,
    private readonly histories: ProductHistoryRepositoryImpl,
  ) {}

  private async assertSamplerAccess(actor: ActiveUserData, samplerId: string) {
    if (!isValidObjectId(samplerId))
      throw new BadRequestException('نمونه‌بردار معتبر انتخاب کنید.');
    const sampler = await this.products.model.db.collection('users').findOne(
      {
        _id: new Types.ObjectId(samplerId),
        type: { $in: ['personnel', 'regular'] },
        isActive: true,
      },
      { projection: { branchId: 1 } },
    );
    if (!sampler) throw new BadRequestException('نمونه‌بردار فعال پیدا نشد.');
    if (
      String(actor.id) === samplerId ||
      OPERATIONAL_PRODUCT_ROLES.some((role) => actor.groups?.includes(role))
    )
      return;
    const operator = await this.products.model.db.collection('users').findOne(
      {
        _id: new Types.ObjectId(actor.id),
        isActive: true,
      },
      { projection: { branchId: 1 } },
    );
    if (
      operator?.branchId &&
      String(operator.branchId) === String(sampler.branchId) &&
      SAMPLING_SUPERVISORS.some((role) => actor.groups?.includes(role))
    )
      return;
    throw new ForbiddenException(
      'دسترسی به سریال‌های این نمونه‌بردار مجاز نیست.',
    );
  }

  async personnelCode(actor: ActiveUserData, samplerId: string): Promise<string> {
    await this.assertSamplerAccess(actor, samplerId);
    const record = await this.products.model.db.collection('personnels').findOne(
      { userId: { $in: [new Types.ObjectId(samplerId), samplerId] } },
      { projection: { personnelCode: 1 } },
    );
    return String(record?.personnelCode ?? '').trim();
  }

  private async listProducts(session?: ClientSession) {
    const categories = await this.products.model.db
      .collection('productcategories')
      .find(
        {
          $or: [
            { key: OPERATIONAL_CATEGORY_KEY },
            { name: OPERATIONAL_CATEGORY_NAME },
          ],
        },
        { session },
      )
      .toArray();
    return categories.length
      ? this.products.model
          .find({
            categoryId: { $in: categories.map((category) => category._id) },
            operationalKey: { $type: 'string' },
            archivedAt: null,
          })
          .select('name operationalKey')
          .session(session ?? null)
          .lean()
      : [];
  }

  async listAvailable(actor: ActiveUserData, samplerId: string) {
    await this.assertSamplerAccess(actor, samplerId);
    const products = await this.listProducts();
    const byProduct = new Map(
      products.map(
        (item) =>
          [
            String(item._id),
            {
              productId: String(item._id),
              productName: item.name,
              key: item.operationalKey,
              codes: new Set<number>(),
            },
          ] as const,
      ),
    );
    if (products.length === 0) return [];
    const rows = await this.histories.model.collection
      .find(
        {
          productId: {
            $in: products.flatMap((product) => [
              product._id,
              String(product._id),
            ]),
          },
          userId: { $in: [new Types.ObjectId(samplerId), samplerId] },
        },
        { projection: { productId: 1, unUsedCodes: 1 } },
      )
      .toArray();
    for (const row of rows) {
      const product = byProduct.get(String(row.productId));
      for (const code of row.unUsedCodes ?? []) {
        if (Number.isSafeInteger(code) && code >= 0) product?.codes.add(code);
      }
    }
    return [...byProduct.values()].map(({ codes, ...product }) => ({
      ...product,
      unUsedCodes: [...codes].sort((a, b) => a - b),
    }));
  }

  prepare(
    processKey: string,
    taskKey: string,
    saved: SampleData,
    submitted: SampleData,
  ) {
    if (!SAMPLING_PROCESSES.has(processKey)) return undefined;
    if (taskKey.endsWith('SamplingForm') &&
        !['official','unofficial'].includes(submitted.CaseType)) {
      throw new BadRequestException('نوع درخواست را مشخص کنید.');
    }
    const claims: Claim[] = [];
    const add = (reference: Omit<Claim, 'code'>, raw: unknown) => {
      if (raw == null || raw === '') return;
      if (
        (typeof raw !== 'number' && typeof raw !== 'string') ||
        !/^\d+$/.test(String(raw)) ||
        !Number.isSafeInteger(Number(raw))
      ) {
        throw new BadRequestException('سریال کالای نمونه‌برداری نامعتبر است.');
      }
      claims.push({ ...reference, code: Number(raw) });
    };
    if (processKey === 'QazvinSampling' && taskKey === 'QazvinSamplingForm') {
      add({ key: SAMPLING_FORM_KEY }, submitted.FormNo);
      if (!claims.length)
        throw new BadRequestException('شماره فرم را از انبار بازرس انتخاب کنید.');
      // File-level selections are consumed once, regardless of report row count.
      const rows = Array.isArray(submitted.Seals)
        ? [{ seals: submitted.Seals }]
        : submitted.GoodsRows ?? [];
      for (const row of rows) {
        const seals =
          Array.isArray(row.seals) && row.seals.length ? row.seals : [row];
        for (const seal of seals) {
          if (seal.seal == null || seal.seal === '') continue;
          const type = seal.sealType ?? row.sealType;
          if (type !== 'label' && type !== 'strap') {
            throw new BadRequestException('نوع پلمپ نامعتبر است.');
          }
          const key = SEAL_KEYS[type];
          add(seal.sealProductId ? { key, productId: seal.sealProductId } : { key }, seal.seal);
        }
      }
      if (!claims.some(c => c.key === SEAL_KEYS.label || c.key === SEAL_KEYS.strap)) {
        throw new BadRequestException('حداقل یک پلمپ برای نمونه‌برداری انتخاب کنید.');
      }
      return {
        samplerId: String(submitted.SamplerId ?? saved.SamplerId ?? ''),
        claims,
      };
    }
    if (taskKey !== 'InspectorForm' || submitted.InspectorStatus !== 'finish')
      return undefined;
    for (const row of submitted.ProductsData ?? []) {
      const entries = [
        ...(Array.isArray(row.PackingType) ? row.PackingType : []),
        ...(processKey === 'ProductiveSampling' &&
        Array.isArray(row.ControlSample)
          ? row.ControlSample.flat(2)
          : []),
      ];
      for (const item of entries) {
        if (!Array.isArray(item?.codes)) continue;
        for (const code of item.codes)
          add({ productId: String(item.productId ?? '') }, code);
      }
    }
    return { samplerId: String(saved.SamplerId ?? ''), claims };
  }

  async complete<T>(
    actor: ActiveUserData,
    {
      samplerId,
      claims,
      taskId,
    }: { samplerId: string; claims: Claim[]; taskId: string },
    save: (session: ClientSession) => Promise<T>,
  ): Promise<T> {
    await this.assertSamplerAccess(actor, samplerId);
    try {
      let result: T;
      await this.histories.model.db.transaction(async (session) => {
        const products = await this.listProducts(session);
        const selected = new Set<string>();
        for (const claim of claims) {
          const product = products.find((item) =>
            claim.key !== undefined
              ? item.operationalKey === claim.key
              : String(item._id) === claim.productId,
          );
          if (!product || (claim.productId && String(product._id) !== claim.productId))
            throw new BadRequestException(
              'قلم عملیاتی فعال برای این سریال پیدا نشد.',
            );
          const id = String(product._id);
          const selection = `${id}:${claim.code}`;
          if (selected.has(selection))
            throw new BadRequestException(
              'یک سریال بیش از یک بار انتخاب شده است.',
            );
          selected.add(selection);
          const updated = await this.histories.model.collection.updateOne(
            {
              ...buildAssigneeProductCodesFilter(
                id,
                samplerId,
                (value) => new Types.ObjectId(value),
              ),
              unUsedCodes: claim.code,
            },
            { $pull: { unUsedCodes: claim.code } },
            { session },
          );
          if (!updated.modifiedCount) {
            throw new ConflictException(
              `سریال ${claim.code} دیگر برای این نمونه‌بردار قابل استفاده نیست.`,
            );
          }
          await this.histories.model.db
            .collection<{
              _id: string;
              taskId: string;
              productId: string;
              samplerId: string;
              code: number;
              usedAt: Date;
            }>('samplinginventoryconsumptions')
            .insertOne(
              {
                _id: selection,
                taskId,
                productId: id,
                samplerId,
                code: claim.code,
                usedAt: new Date(),
              },
              { session },
            );
        }
        const saved = await save(session);
        if (!saved)
          throw new ConflictException(
            'مرحله هم‌زمان تغییر کرد. صفحه را تازه کنید.',
          );
        result = saved;
      });
      return result;
    } catch (error) {
      if (error?.code === 11000)
        throw new ConflictException('یکی از سریال‌ها قبلاً مصرف شده است.');
      throw error;
    }
  }
}
