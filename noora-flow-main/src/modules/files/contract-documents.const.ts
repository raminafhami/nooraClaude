/** Shared document definition for contract-number file storage. */
export const CONTRACT_NUMBER_DOCUMENTS = {
  types: {
    contract: {
      title: 'قرارداد بازرسی / CONTRACT',
      extensions: ['docx', 'pdf'],
      multiple: false,
    },
  },
  folders: {
    contract: {
      title: 'قرارداد / CONTRACT',
      types: ['contract'],
    },
  },
};
