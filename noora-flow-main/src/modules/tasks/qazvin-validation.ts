import { BadRequestException } from '@nestjs/common';

function serial(value: unknown): boolean {
  return typeof value === 'string' && /^(0|[1-9]\d*)$/.test(value) &&
    Number.isSafeInteger(Number(value));
}

export function validateQazvinForm(data: Record<string, any>) {
  const filled = (x: unknown) => typeof x === 'string' && x.trim().length > 0;
  const required = [
    'BuyerId','BuyerAddress','BuyerNationalId','ShipmentType',
    'FormNo','FormDate','CoordinatorName','SamplingTime','SamplingCustoms',
    'SamplingPlace','SamplingPlaceDetail','DeclarationNo','DeclarationDate',
    'SamplerId','FinalResult',
  ];
  if (!['done','notDone'].includes(data.PhotoStatus) ||
      !['yes','no'].includes(data.NonConformityStatus))
    throw new BadRequestException('وضعیت عکس‌برداری و عدم انطباق را مشخص کنید.');
  required.push(data.PhotoStatus === 'done' ? 'MinPhotos' : 'NoPhotoReason');
  if (data.NonConformityStatus === 'yes') required.push('NonConformityDescription');
  if (required.some(key => !filled(data[key])))
    throw new BadRequestException('اطلاعات الزامی نمونه‌برداری ناقص است.');
  if (!['import', 'export'].includes(data.ShipmentType))
    throw new BadRequestException('نوع محموله را انتخاب کنید.');
  const declaration = data.DeclarationNo.replace(/[۰-۹٠-٩]/g,
    (digit: string) => String(digit.charCodeAt(0) & 15));
  const isExport = data.ShipmentType === 'export';
  if (!(isExport ? /^\d{7}$/ : /^\d{8}$/).test(declaration))
    throw new BadRequestException(isExport
      ? 'شماره اظهارنامه صادراتی باید دقیقاً ۷ رقم باشد.'
      : 'شماره اظهارنامه وارداتی باید دقیقاً ۸ رقم باشد.');
  if (!serial(data.FormNo) || (data.FormCode && data.FormCode !== data.FormNo))
    throw new BadRequestException('شماره فرم را از انبار بازرس انتخاب کنید.');
  for (const key of ['LabReferralNo', 'LabName']) {
    if (data[key] != null && typeof data[key] !== 'string')
      throw new BadRequestException('اطلاعات آزمایشگاه معتبر نیست.');
    data[key] = data[key]?.trim() ?? '';
  }
  if (!Array.isArray(data.CustomsTariffNos) || !data.CustomsTariffNos.length ||
      data.CustomsTariffNos.some(code => !/^\d{8}$/.test(code)))
    throw new BadRequestException('کد تعرفه معتبر وارد کنید.');
  if (!Array.isArray(data.GoodsRows) || !data.GoodsRows.length ||
      data.GoodsRows.some(row => ['description','specs','weight','sample','marking','packageCount','packageType']
        .some(key => !filled(row?.[key]))))
    throw new BadRequestException('تمام اطلاعات ردیف‌های کالا را وارد کنید.');
  if (!Array.isArray(data.Seals) || !data.Seals.length ||
      data.Seals.some(x => !['strap','label'].includes(x?.sealType) || !serial(x?.seal)))
    throw new BadRequestException('حداقل یک پلمپ معتبر انتخاب کنید.');
  if (!/^\d+$/.test(data.ServicePrice) || !Number.isSafeInteger(+data.ServicePrice) || +data.ServicePrice <= 0)
    throw new BadRequestException('مبلغ خالص نمونه‌برداری معتبر نیست.');
  data.DeclarationNo = declaration;
  // Older workflow versions still require these fields. Derive them from the selections.
  data.FormCode = data.FormNo;
  data.SealNumber = data.Seals[0].seal;
  data.SealType = data.Seals[0].sealType;
  data.SealProductId = data.Seals[0].sealProductId ?? '';
}
