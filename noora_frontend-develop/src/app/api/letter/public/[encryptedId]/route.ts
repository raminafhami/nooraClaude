import ky, { HTTPError } from "ky";
import { NextResponse } from "next/server";

import { routes } from "@/routes";
import { normalizeLetterEncryptedId } from "@/secretariat/utils/normalizeLetterEncryptedId";

async function GET(
	_request: Request,
	{ params }: { params: { encryptedId: string } },
) {
	const encryptedId = normalizeLetterEncryptedId(params.encryptedId);
	if (!encryptedId) {
		return NextResponse.json({ success: false, statusCode: 404, message: "Letter not found." }, { status: 404 });
	}

	try {
		const pdf = await ky.get(
			`${routes.externalApi}/process-instances/${encryptedId}/public/letter`,
			{ timeout: 75000, retry: 0 },
		);
		return new NextResponse(pdf.body, {
			headers: { "Content-Type": "application/pdf", "Cache-Control": "private, no-store" },
		});
	} catch (error) {
		const status = error instanceof HTTPError && error.response.status === 404 ? 404 : 500;
		return NextResponse.json(
			{ success: false, statusCode: status, message: status === 404 ? "Letter not found." : "Letter PDF could not be generated." },
			{ status },
		);
	}
}

export { GET };
