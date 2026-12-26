import apiClient from "@/api/client";

export async function getTemplateString(
	instanceId: string,
	templateName: string,
	variables: string[],
	download: boolean = false,
	withDesign = false,
): Promise<string | null> {
	const url = `files/${instanceId}/export/vars/${variables.join(
		",",
	)}?template=${templateName}&download=${download ? "1" : "0"}&withDesign=${withDesign ? "1" : "0"}`;

	return await apiClient.send({
		method: "get",
		url,
		responseType: "text",
	});
}

export async function getTemplatePdf(
	instanceId: string,
	templateName: string,
	variables: string[],
	withDesign = false,
): Promise<Blob> {
	return apiClient.send({
		method: "get",
		url: `files/${instanceId}/export/vars/${variables.join(",")}`,
		searchParams: { template: templateName, download: "1", withDesign: withDesign ? "1" : "0" },
		responseType: "blob",
	});
}
