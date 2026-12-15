/** Shared document definition for contract-number file storage. */
export const CONTRACT_NUMBER_DOCUMENTS = {
  types: {
    contract: {
      title: 'قرارداد بازرسی / CONTRACT',
      extensions: ['docx', 'pdf'],
      multiple: false,
    },
    addendum: {
      title: 'الحاقیه / ADDENDUM',
      extensions: ['docx', 'pdf'],
      multiple: true,
    },
    amendment: {
      title: 'اصلاحیه / AMENDMENT',
      extensions: ['docx', 'pdf'],
      multiple: true,
    },
  },
  folders: {
    contract: {
      title: 'قرارداد / CONTRACT',
      types: ['contract'],
    },
    addendum: {
      title: 'الحاقیه‌ها',
      types: ['addendum'],
    },
    amendment: {
      title: 'اصلاحیه‌ها',
      types: ['amendment'],
    },
  },
};

/** File types stored on the contract-number document host. */
export const CONTRACT_SHARED_FILE_TYPES = [
  'contract',
  'addendum',
  'amendment',
] as const;

export type ContractSharedFileType =
  (typeof CONTRACT_SHARED_FILE_TYPES)[number];
