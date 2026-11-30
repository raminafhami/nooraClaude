import { NextRequest } from "next/server";

import getUniversalSession from "@/auth/utils/getUniversalSession";
import { routes } from "@/routes";

export async function GET(
	request: NextRequest,
	{ params }: { params: { id: string } },
) {
	const { accessToken } = getUniversalSession();

	const headers = new Headers();
	headers.append("Authorization", `Bearer ${accessToken}`);

	// not new URL("/files/...", base): a leading slash drops the base path (/backend)
	const base = (routes.externalApi ?? "").replace(/\/$/, "");
	return await fetch(`${base}/files/${params.id}`, {
		method: "get",
		headers: headers,
	});
}
