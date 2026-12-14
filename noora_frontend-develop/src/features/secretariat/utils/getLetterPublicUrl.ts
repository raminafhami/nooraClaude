import { routes } from "@/routes";

function getLetterPublicUrl(instanceEncryptedId: string): string {
	return new URL(`/letter/${instanceEncryptedId}`, routes.app).href;
}

export { getLetterPublicUrl };
