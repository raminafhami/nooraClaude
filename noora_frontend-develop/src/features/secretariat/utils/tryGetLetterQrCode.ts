import { Instance } from "@/felo/instances/models/Instance";
import { getInstanceEncryptedId } from "@/felo/instances/services/getInstanceEncryptedId";

import { getLetterPublicUrl } from "./getLetterPublicUrl";
import { getLetterQrCode } from "./getLetterQrCode";

async function tryGetLetterQrCode(
	instance: Pick<Instance, "id" | "parameters">,
): Promise<string | null> {
	if (instance.parameters?.["LetterReviewStatus"] !== "forward") {
		return null;
	}

	const encryptedId = await getInstanceEncryptedId(instance.id);
	return getLetterQrCode(getLetterPublicUrl(encryptedId));
}

export { tryGetLetterQrCode };
