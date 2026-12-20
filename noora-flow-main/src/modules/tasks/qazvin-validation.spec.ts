import { validate } from 'class-validator';
import { UpdatePersonnelDto } from '../personnel/dto/update-personnel.dto';
import { validateQazvinForm } from './qazvin-validation';

jest.mock('../personnel/schemas/personnel.schema', () => ({ AcademicType: class {} }));

describe('Qazvin sampling', () => {
  const data = {
    BuyerId: 'buyer', BuyerAddress: 'address', BuyerNationalId: '001',
    ShipmentType: 'import', FormCode: '1', FormNo: '2', FormDate: '1405/01/02',
    CoordinatorName: 'A', SamplingTime: '12:00', SamplingCustoms: 'Qazvin',
    SamplingPlace: 'warehouse', SamplingPlaceDetail: 'A', DeclarationNo: '3',
    DeclarationDate: '1405/01/02', SamplerId: 'sampler', FinalResult: 'ok',
    PhotoStatus: 'notDone', NoPhotoReason: 'N/A', NonConformityStatus: 'no',
    CustomsTariffNos: ['96190000'], ServicePrice: '1000',
    GoodsRows: [{ description: 'item', specs: 'a', weight: '2', sample: '1',
      marking: 'A', packageCount: '1', packageType: 'box' }],
    Seals: [{ sealType: 'strap', seal: '1254' }],
  };

  it('accepts absent or empty economic and personnel codes', () => {
    expect(() => validateQazvinForm(data)).not.toThrow();
    expect(() => validateQazvinForm({
      ...data, BuyerEconomicCode: '', InspectorPersonnelNo: '',
    })).not.toThrow();
  });

  it.each(['BuyerAddress', 'BuyerNationalId', 'SamplerId', 'Seals', 'ServicePrice'])(
    'still requires %s at completion', key => {
      expect(() => validateQazvinForm({ ...data, [key]: '' })).toThrow();
    },
  );

  it.each(['00142', ''])('allows updating just the personnel code to %j', async code => {
    const update = Object.assign(new UpdatePersonnelDto(), { personnelCode: code });
    expect(await validate(update)).toEqual([]);
  });
});
