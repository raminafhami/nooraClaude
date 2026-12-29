import { ContractNumberService } from './contract-number.service';
import { suggestGoods } from './goods-suggestions';

describe('saved goods suggestions', () => {
  it('unifies Arabic letters, case and separators but preserves the original label', () => {
    expect(suggestGoods('كالا ي', ['کالا‌ی صنعتی', 'كالاي صنعتی', 'سایر'], [])).toEqual(['کالا‌ی صنعتی']);
    expect(suggestGoods('va', ['Valve, special'], ['PIPE,VALVE'])).toEqual(['VALVE', 'Valve, special']);
  });

  it('ranks prefixes first, matches literal punctuation and limits results', () => {
    expect(suggestGoods('شیر', ['قطعه شیر', 'شیر آب', 'شیر'], [])).toEqual(['شیر', 'شیر آب', 'قطعه شیر']);
    expect(suggestGoods('.*', ['A.B', 'X.*Y'], [])).toEqual(['X.*Y']);
    expect(suggestGoods('ax', Array.from({ length: 20 }, (_, i) => 'AX' + i), [])).toHaveLength(10);
  });

  it('reads contract and case names in branch scope, skipping short and invalid searches', async () => {
    const cases = { distinct: jest.fn().mockResolvedValueOnce(['PIPE']).mockResolvedValueOnce(['PISTON,BOX']) };
    const model = { distinct: jest.fn().mockResolvedValue(['PIN']), db: { collection: () => cases } };
    const service = new ContractNumberService({ model } as any, undefined, undefined, undefined);
    for (const query of ['p‌ ', null, ['xx'], 'a'.repeat(151)]) {
      await expect(service.goodsSuggestions(query, 'local')).resolves.toEqual([]);
    }
    expect(model.distinct).not.toHaveBeenCalled();
    await expect(service.goodsSuggestions('pi', 'local')).resolves.toEqual(['PIN', 'PIPE', 'PISTON']);
    expect(model.distinct.mock.calls[0][1]).toMatchObject({
      isDeleted: { $ne: true }, branchId: { $in: ['local', null] },
    });
    for (const [, scope] of cases.distinct.mock.calls) {
      expect(scope['parameters.BranchId'].$in).toEqual(['local', null]);
      expect(scope.status.$in).not.toContain('cancelled');
    }
  });
});
