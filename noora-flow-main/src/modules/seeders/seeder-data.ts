import { Types } from 'mongoose';
import {
  CategoryKeys,
  CategoryTypes,
  IndustryTypes,
  ProjectType,
} from 'src/common/const/enums';

export const industries = [
  {
    _id: new Types.ObjectId('65131335c5b4320012345678'),
    name: 'تولیدی',
    type: IndustryTypes.MAIN,
  },
  {
    _id: new Types.ObjectId('65131335c5b4320012345679'),
    name: 'خدماتی',
    type: IndustryTypes.MAIN,
  },
  {
    _id: new Types.ObjectId('65131335c5b432001234567a'),
    name: 'مصرفی',
    type: IndustryTypes.MAIN,
  },
];

export const productionSubIndustries = [
  {
    name: 'دارویی',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345678'),
  },
  {
    name: 'سیم و کابل',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345678'),
  },
  {
    name: 'شیمیایی و پتروشیمی',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345678'),
  },
  {
    name: 'فلزات اساسی',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345678'),
  },
  {
    name: 'کاغذ',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345678'),
  },
  {
    name: 'لاستیک و پلاستیک',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345678'),
  },
  {
    name: 'لوازم پزشکی و علمی',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345678'),
  },
  {
    name: 'مبلمان',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345678'),
  },
  {
    name: 'محصولات فلزی',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345678'),
  },
  {
    name: 'مصالح ساختمانی',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345678'),
  },
  {
    name: 'معدن کاوی',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345678'),
  },
  {
    name: 'نساجی',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345678'),
  },
  {
    name: 'نفت و گاز',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345678'),
  },
  {
    name: 'جهیزات دفاعی و فضا نوردی',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345678'),
  },
  {
    name: 'تکنولوژی های پیشرفته',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345678'),
  },
  {
    name: 'ماشین آلات و تجهیزات صنعتی',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345678'),
  },
  {
    name: 'مهندسی ساختمان عملیات عمرانی',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345678'),
  },
  {
    name: 'وسایل نقلیه و خدمات وابسته',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345678'),
  },
  {
    name: 'برق و الکترونیک',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345678'),
  },
];

export const servicesSubIndustries = [
  {
    name: 'امنیتی و دفاعی',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345679'),
  },
  {
    name: 'پست',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345679'),
  },
  {
    name: 'تحقیقات و تحصیلات تکمیلی',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345679'),
  },
  {
    name: 'سلامت و بهداشت',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345679'),
  },
  {
    name: 'آژانس ها ی خدمات مسافرتی',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345679'),
  },
  {
    name: 'انتشارات و رسانه ها',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345679'),
  },
  {
    name: 'بانک',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345679'),
  },
  {
    name: 'بیمه',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345679'),
  },
  {
    name: 'حمل و نقل و انبارداری',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345679'),
  },
  {
    name: 'خدمات حرفه ای و مشاوره',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345679'),
  },
  {
    name: 'خدمات شهری',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345679'),
  },
  {
    name: 'سرگرمی و تفریحات',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345679'),
  },
  {
    name: 'مخابرات',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345679'),
  },
  {
    name: 'هتل داری و رستوران',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b4320012345679'),
  },
];

export const consumerSubIndustries = [
  {
    name: 'عمده فروشی و پخش',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b432001234567a'),
  },
  {
    name: 'کفش و محصولات چرمی',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b432001234567a'),
  },
  {
    name: 'لوازم خانگی',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b432001234567a'),
  },
  {
    name: 'محصولات آرایشی و بهداشتی',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b432001234567a'),
  },
  {
    name: 'مواد غذایی، آشامیدنی و دخانیات',
    type: IndustryTypes.SUB,
    parentId: new Types.ObjectId('65131335c5b432001234567a'),
  },
];

export const activityProject = [
  {
    _id: new Types.ObjectId('6701313e7d85eab881b3a44d'),
    name: 'فعالیت های مربوط به خریداران نورا آزما بین الملل',
    statuses: [
      { name: 'برنامه ریزی شده', order: 1 },
      { name: 'لغو شده', order: 2 },
      { name: 'انجام شده', order: 3 },
    ],
    members: [],
    type: ProjectType.ACTIVITY,
    createdBy: '64fc34ccac4d2e3326f95a5c',
  },
];

// Financial categories the code looks up by `key` (inspection flows, incomes,
// costs). The category UI cannot set a key, so they must be seeded.
export const systemCategories = [
  {
    type: CategoryTypes.Income,
    key: 'inspection-certificate',
    code: 'inspection-certificate',
    title: 'کارمزد بازرسی و صدور گواهی',
  },
  {
    type: CategoryTypes.Income,
    key: 'sampling',
    code: 'sampling',
    title: 'نمونه‌برداری',
  },
  {
    type: CategoryTypes.Cost,
    key: 'customer',
    code: 'customer',
    title: 'کارمزد مشتری',
  },
  {
    type: CategoryTypes.Cost,
    key: 'agency',
    code: 'agency',
    title: 'کارمزد نمایندگی',
  },
  {
    type: CategoryTypes.Cost,
    key: 'marketer',
    code: 'marketer',
    title: 'کارمزد بازاریاب',
  },
  {
    type: CategoryTypes.Cost,
    key: 'coordinator',
    code: 'coordinator',
    title: 'کارمزد هماهنگ کننده',
  },
  {
    type: CategoryTypes.Cost,
    key: CategoryKeys.Insurance,
    code: CategoryKeys.Insurance,
    title: 'بیمه',
  },
  {
    type: CategoryTypes.overdue,
    key: CategoryKeys.Overdue,
    code: CategoryKeys.Overdue,
    title: 'جریمه دیرکرد',
  },
];

// Counters read by key (certificate and invoice numbers).
export const systemIndicators = [
  {
    key: 'ic-certificate',
    title: 'شماره گواهی بازرسی',
    counter: 1000,
    format: '${counter}',
  },
  {
    key: 'coi-certificate',
    title: 'شماره گواهی مبدا (COI)',
    counter: 1000,
    format: '${counter}',
  },
  // invoices: every (pre-)invoice gets a number; official invoices also get a
  // financial number when issued
  {
    key: 'invoice',
    title: 'شماره فاکتور',
    counter: 1000,
    format: '${counter}',
  },
  {
    key: 'officialFinNo',
    title: 'شماره مالی فاکتور رسمی',
    counter: 1000,
    format: '${counter}',
  },
  {
    key: 'qazvin-sampling',
    title: 'شماره پرونده نمونه برداری قزوین',
    counter: 1000,
    format: '${counter}',
  },
];

/**
 * System roles referenced by nav allowlists, BPMN candidateGroups /
 * candidateStarterGroups, isAuthorized lists, and prior seeders.
 *
 * Upserted by name only when missing — never overwrites customer
 * permissions, titles, memberships, or a non-empty parentId.
 * Every catalog role gets label `"system"` (addToSet on existing).
 *
 * `parentName` is role→role hierarchy (UserGroup.parentId). It is NOT the
 * PDF «گروه‌ها» column (those are type=group units). Derived from admin UI
 * tree + domain families (IC/COI/financial/HR/branch) + PDF manager/subordinate
 * pattern where names map cleanly. Roots omit parentName.
 */
export type SystemRoleSeed = {
  name: string;
  title: string;
  /** Catalog parent role `name` (resolved to parentId on create / empty repair). */
  parentName?: string;
  /**
   * When true, ensure manage-all permission on create and via $addToSet on
   * existing (super-admin / system-admin).
   */
  manageAll?: boolean;
  /** When true, attach performance_report read on create (ceo / hr-manager). */
  performanceReportRead?: boolean;
};

export const systemUserGroups: SystemRoleSeed[] = [
  // Roots / prior seeders
  {
    name: 'super-admin',
    title: 'مدیر ارشد سیستم',
    manageAll: true,
  },
  // Menu gates use `system-admin` (distinct from super-admin).
  {
    name: 'system-admin',
    title: 'مدیر سیستم',
    manageAll: true,
  },
  { name: 'ceo', title: 'مدیرعامل', performanceReportRead: true },
  {
    name: 'hr-manager',
    title: 'مدیر منابع انسانی',
    performanceReportRead: true,
  },
  { name: 'inspection-coordinator', title: 'هماهنگ کننده بازرسی' },
  { name: 'sampling-officer', title: 'مسئول نمونه برداری' },
  { name: 'staff', title: 'کارمند' },
  { name: 'admins', title: 'ادمین' },
  { name: 'qa-manager', title: 'مدیر تضمین کیفیت' },
  { name: 'stakeholders-management', title: 'مدیریت ذینفعان' },
  { name: 'storeroom-management', title: 'مدیریت انبار' },
  { name: 'coi-manager', title: 'مدیر COI' },
  { name: 'ic-manager', title: 'مدیر IC' },
  { name: 'financial-expert', title: 'کارشناس مالی' },
  { name: 'branch-manager', title: 'مدیر شعبه' },
  { name: 'buyers-manage', title: 'مدیریت خریداران' },
  { name: 'customers-manager', title: 'مدیریت مشتریان' },
  { name: 'credit-manager', title: 'مدیر اعتبار' },

  // Children (parentName → role.name of parent)
  {
    name: 'training-manager',
    title: 'مدیر آموزش',
    parentName: 'hr-manager',
  },
  {
    name: 'property-manage',
    title: 'مدیریت اموال',
    parentName: 'storeroom-management',
  },
  {
    name: 'coi-admin',
    title: 'ادمین COI',
    parentName: 'coi-manager',
  },
  {
    name: 'coi-expert',
    title: 'کارشناس COI',
    parentName: 'coi-admin',
  },
  {
    name: 'ic-expert',
    title: 'کارشناس IC',
    parentName: 'ic-manager',
  },
  // Typo kept on purpose: InvoiceIssuance.bpmn uses this spelling.
  {
    name: 'finacial-expert',
    title: 'کارشناس مالی (املای BPMN)',
    parentName: 'financial-expert',
  },
  {
    name: 'financial-assistant',
    title: 'دستیار مالی',
    parentName: 'financial-expert',
  },
  {
    name: 'secretary',
    title: 'دبیر',
    parentName: 'ceo',
  },
  {
    name: 'coordinator',
    title: 'هماهنگ‌کننده',
    parentName: 'inspection-coordinator',
  },
  {
    name: 'marketer',
    title: 'بازاریاب',
    parentName: 'coordinator',
  },
  {
    name: 'coordinator-marketer',
    title: 'هماهنگ‌کننده/بازاریاب',
    parentName: 'coordinator',
  },
  {
    name: 'surveyors',
    title: 'نمونه بردار',
    parentName: 'sampling-officer',
  },
  {
    name: 'branch-admin',
    title: 'ادمین شعبه',
    parentName: 'branch-manager',
  },
  {
    name: 'bandarabbas',
    title: 'بندرعباس',
    parentName: 'branch-manager',
  },
  {
    name: 'bushehr',
    title: 'بوشهر',
    parentName: 'branch-manager',
  },
  {
    name: 'ika',
    title: 'امام خمینی',
    parentName: 'branch-manager',
  },
  {
    name: 'buyers-view',
    title: 'مشاهده خریداران',
    parentName: 'buyers-manage',
  },
];
