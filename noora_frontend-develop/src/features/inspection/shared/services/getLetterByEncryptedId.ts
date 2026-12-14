import ky from "ky";

import { routes } from "@/routes";

async function getLetterByEncryptedId(encryptedId: string): Promise<Blob> {
	const response = await ky
		.get(`${routes.internalApi}/letter/public/${encodeURIComponent(encryptedId)}`, {
			throwHttpErrors: true,
			timeout: 80000,
		})
		.blob();

	return response;
}

export { getLetterByEncryptedId };
