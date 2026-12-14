export function normalizeLetterEncryptedId(value: string): string | undefined {
	const id = value.replace(/%3A/i, ":");
	return /^[0-9a-f]{32}:[0-9a-f]{48}$/i.test(id) ? id : undefined;
}
