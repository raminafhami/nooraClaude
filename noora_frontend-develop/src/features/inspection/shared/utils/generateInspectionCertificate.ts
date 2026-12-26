import { certificateFilename } from "./certificateFilename";
import { Instance } from "@/felo/instances/models/Instance";
import generateTemplate from "@/template-engine/services/generateTemplate";

async function generateInspectionCertificate(
	instance: Instance,
	args: {
		keys: string[];
		template: string;
		withDesign?: boolean;
		qrCode?: string | null;
	},
): Promise<string> {
	const isDraft =
		!instance.parameters?.["CertificateIssueNo"] ||
		!instance.parameters?.["CertificateIssueDate"];

	const withDesign = !isDraft && !!args.withDesign;

	const qrCode = !isDraft && args.qrCode ? args.qrCode : undefined;

	const data = {
		caseNo: instance.caseNo,
		withDesign,
		withSignature: !isDraft,
		qrCode,
		...args.keys.reduce<Record<string, any>>(
			(obj, curr) => ({ ...obj, [curr]: instance.parameters?.[curr] }),
			{},
		),
	};

	const outputName = certificateFilename(instance.caseNo, instance.processKey, isDraft);

	const result = await generateTemplate({
		instanceId: instance.id,
		name: args.template,
		output: outputName,
		data,
		download: false,
	});

	return result;
}

export { generateInspectionCertificate };
