import { validate } from 'class-validator';
import { UpdatePersonnelDto } from '../personnel/dto/update-personnel.dto';
import { validateQazvinForm } from './qazvin-validation';

jest.mock('../personnel/schemas/personnel.schema', () => ({ AcademicType: class {} }));

describe('Qazvin sampling', () => {
  const data = {
    BuyerId: 'buyer', BuyerAddress: 'address', BuyerNationalId: '001',
    ShipmentType: 'import', FormNo: '2', FormDate: '1405/01/02',
    CoordinatorName: 'A', SamplingTime: '12:00', SamplingCustoms: 'Qazvin',
    SamplingPlace: 'warehouse', SamplingPlaceDetail: 'A', DeclarationNo: '01234567',
    DeclarationDate: '1405/01/02', SamplerId: 'sampler', FinalResult: 'ok',
    PhotoStatus: 'notDone', NoPhotoReason: 'N/A', NonConformityStatus: 'no',
    CustomsTariffNos: ['96190000'], ServicePrice: '1000',
    GoodsRows: [{ description: 'item', specs: 'a', weight: '2', sample: '1',
      marking: 'A', packageCount: '1', packageType: 'box' }],
    Seals: [{ sealType: 'strap', seal: '1254' }],
  };

  it('accepts absent or empty economic and personnel codes', () => {
    expect(() => validateQazvinForm({ ...data })).not.toThrow();
    expect(() => validateQazvinForm({
      ...data, BuyerEconomicCode: '', InspectorPersonnelNo: '',
    })).not.toThrow();
  });

  it.each([
    ['export', '0123456', '0123456'], ['import', '01234567', '01234567'],
    ['export', '۰۱۲۳۴۵۶', '0123456'], ['import', '٠١٢٣٤٥٦٧', '01234567'],
  ])('normalizes %s declarations without losing zeros: %s', (ShipmentType, DeclarationNo, expected) => {
    const form = { ...data, ShipmentType, DeclarationNo };
    validateQazvinForm(form);
    expect(form.DeclarationNo).toBe(expected);
  });

  it.each([
    ['export', '123456'], ['export', '12345678'], ['import', '1234567'],
    ['import', '123456789'], ['export', '12X4567'], ['import', '1234-567'],
    ['unknown', '12345678'], ['import', ' 1234567'],
  ])('rejects invalid %s declaration %s', (ShipmentType, DeclarationNo) => {
    expect(() => validateQazvinForm({ ...data, ShipmentType, DeclarationNo })).toThrow();
  });

  it('uses the selected serials for older workflow fields and preserves lab information', () => {
    const form = { ...data, SealNumber: '9999', LabName: ' آزمایشگاه مثال ', LabReferralNo: 'A-001' };
    validateQazvinForm(form);
    expect(form).toMatchObject({
      FormCode: '2', FormNo: '2', SealNumber: '1254', SealType: 'strap',
      LabName: 'آزمایشگاه مثال', LabReferralNo: 'A-001',
    });
  });

  it.each([
    { FormCode: '99' }, { FormNo: '02' }, { FormNo: 'x' },
    { Seals: [{ sealType: 'label', seal: '011' }] },
    { LabName: ['invalid'] }, { LabReferralNo: {} },
  ])('rejects inconsistent serials or invalid lab data %j', values => {
    expect(() => validateQazvinForm({ ...data, ...values })).toThrow();
  });

  it.each(['BuyerAddress', 'BuyerNationalId', 'SamplerId', 'Seals', 'ServicePrice', 'FormNo'])(
    'still requires %s at completion', key => {
      expect(() => validateQazvinForm({ ...data, [key]: '' })).toThrow();
    },
  );

  it.each(['00142', ''])('allows updating just the personnel code to %j', async code => {
    const update = Object.assign(new UpdatePersonnelDto(), { personnelCode: code });
    expect(await validate(update)).toEqual([]);
  });
});
