/** Mirrors backend CONTRACT_NUMBER_DOCUMENTS shared types/folders. */
export const CONTRACT_SHARED_FILE_TYPES = [
	"contract",
	"addendum",
	"amendment",
] as const;

export type ContractSharedFileType =
	(typeof CONTRACT_SHARED_FILE_TYPES)[number];

export const CONTRACT_SHARED_FOLDERS: ContractSharedFileType[] = [
	"contract",
	"addendum",
	"amendment",
];

export function isContractSharedFileType(
	typeName: string,
): typeName is ContractSharedFileType {
	return (CONTRACT_SHARED_FILE_TYPES as readonly string[]).includes(typeName);
}

export function folderForContractSharedType(typeName: string): string {
	return isContractSharedFileType(typeName) ? typeName : "contract";
}
