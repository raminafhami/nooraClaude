import { processDocuments } from './process-documents';

describe('inspection acceptance scan', () => {
  const field = 'inspection_acceptance_letter';
  const original = {
    types: { misc: { multiple: true } },
    folders: { scanned_docs: { title: 'Scans', types: ['misc'] } },
  };

  it.each(['Inspection_Case_IC', 'Inspection_Case_Bank_COI'])(
    'supports existing and new instances of %s without mutating their definitions',
    (key) => {
      const result = processDocuments(key, original);
      expect(result.types[field]).toMatchObject({
        extensions: ['pdf', 'jpg', 'jpeg', 'png'], multiple: false,
      });
      expect(result.folders.scanned_docs).toEqual({ title: 'Scans', types: [field, 'misc'] });
      expect(processDocuments(key, result)).toEqual(result);
      expect(original.folders.scanned_docs.types).toEqual(['misc']);
      expect(processDocuments(key, undefined).folders.scanned_docs.types).toEqual([field]);
    },
  );

  it('does not add the scan to non-banking COI', () => {
    expect(processDocuments('Inspection_Case_COI', original)).toBe(original);
  });
});
