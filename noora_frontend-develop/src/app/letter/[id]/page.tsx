import ky, { HTTPError } from "ky";
import { Metadata } from "next";
import { notFound } from "next/navigation";

import { ApiSuccessResponse } from "@/api/models/ApiResponse";
import { Instance } from "@/felo/instances/models/Instance";
import { InstanceApi } from "@/felo/instances/models/InstanceApi";
import { parseInstance } from "@/felo/instances/utils/parseInstance";
import { routes } from "@/routes";
import { normalizeLetterEncryptedId } from "@/secretariat/utils/normalizeLetterEncryptedId";

import { LetterWidget } from "./_module/LetterWidget";

const metadata: Metadata = {
	title: "استعلام نامه صادره",
};

async function LetterPage({
	params: { id },
}: {
	params: {
		id: string;
	};
}) {
	const encryptedId = normalizeLetterEncryptedId(id);
	if (!encryptedId) notFound();

	const instance: Instance | undefined = await ky
		.get(`${routes.externalApi}/process-instances/${encryptedId}/public`, {
			searchParams: {
				props: [
					"Assignees",
					"LetterDate",
					"LetterReviewStatus",
					"LetterTo",
					"ReviewerPosition",
				].join(","),
			},
			throwHttpErrors: true,
		})
		.json<ApiSuccessResponse<InstanceApi>>()
		.then((response) => parseInstance(response.result))
		.catch((error) => {
			if (error instanceof HTTPError && error.response.status === 404) return undefined;
			throw error;
		});

	if (
		instance?.processKey !== "Secretariat_Letter_Outgoing" ||
		instance.parameters?.["LetterReviewStatus"] !== "forward"
	) {
		notFound();
	}

	return <LetterWidget instance={instance} encryptedId={encryptedId} />;
}

export { metadata };
export default LetterPage;
