const acceptanceScan = 'inspection_acceptance_letter';
const supported = new Set(['Inspection_Case_IC', 'Inspection_Case_Bank_COI']);

type Documents = {
  types?: Record<string, unknown>;
  folders?: Record<string, { title?: string; types: string[] }>;
};

// Both file definition and upload validation go through this resolver.
// Older cases keep their original definitions in MongoDB.
export function processDocuments(key: string, documents: Documents | undefined) {
  if (!supported.has(key)) return documents;
  const scans = documents?.folders?.scanned_docs;
  const current = scans?.types ?? [];
  return {
    ...documents,
    types: {
      ...documents?.types,
      [acceptanceScan]: {
        title: 'اسکن نامه پذیرش بازرسی',
        extensions: ['pdf', 'jpg', 'jpeg', 'png'],
        multiple: false,
      },
    },
    folders: {
      ...documents?.folders,
      scanned_docs: {
        ...scans,
        title: scans?.title ?? 'اسناد اسکن شده / SCANNED DOCS',
        types: current.includes(acceptanceScan) ? current : [acceptanceScan, ...current],
      },
    },
  };
}
