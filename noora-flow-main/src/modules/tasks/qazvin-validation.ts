import { BadRequestException } from '@nestjs/common';

export function validateQazvinForm(data: Record<string, any>) {
  const filled = (x: unknown) => typeof x === 'string' && x.trim().length > 0;
  const required = [
    'BuyerId','BuyerAddress','BuyerNationalId','BuyerEconomicCode','ShipmentType',
    'FormCode','FormNo','FormDate','CoordinatorName','SamplingTime','SamplingCustoms',
    'SamplingPlace','SamplingPlaceDetail','DeclarationNo','DeclarationDate',
    'SamplerId','InspectorPersonnelNo','FinalResult',
  ];
  if (!['done','notDone'].includes(data.PhotoStatus) ||
      !['yes','no'].includes(data.NonConformityStatus))
    throw new BadRequestException('وضعیت عکس‌برداری و عدم انطباق را مشخص کنید.');
  required.push(data.PhotoStatus === 'done' ? 'MinPhotos' : 'NoPhotoReason');
  if (data.NonConformityStatus === 'yes') required.push('NonConformityDescription');
  if (required.some(key => !filled(data[key])))
    throw new BadRequestException('اطلاعات الزامی نمونه‌برداری ناقص است.');
  if (!Array.isArray(data.CustomsTariffNos) || !data.CustomsTariffNos.length ||
      data.CustomsTariffNos.some(code => !/^\d{8}$/.test(code)))
    throw new BadRequestException('کد تعرفه معتبر وارد کنید.');
  if (!Array.isArray(data.GoodsRows) || !data.GoodsRows.length ||
      data.GoodsRows.some(row => ['description','specs','weight','sample','marking','packageCount','packageType']
        .some(key => !filled(row?.[key]))))
    throw new BadRequestException('تمام اطلاعات ردیف‌های کالا را وارد کنید.');
  if (!Array.isArray(data.Seals) || !data.Seals.length ||
      data.Seals.some(x => !['strap','label'].includes(x?.sealType) || !filled(x?.seal)))
    throw new BadRequestException('حداقل یک پلمپ معتبر انتخاب کنید.');
  if (!/^\d+$/.test(data.ServicePrice) || !Number.isSafeInteger(+data.ServicePrice) || +data.ServicePrice <= 0)
    throw new BadRequestException('مبلغ خالص نمونه‌برداری معتبر نیست.');
}
