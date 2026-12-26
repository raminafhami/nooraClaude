import { certificateFilename } from "@/inspection/shared/utils/certificateFilename";
import docxGenerator from "@/docx/docxGenerator";
import { Instance } from "@/felo/instances/models/Instance";

import { COI_CERTIFICATE_KEYS } from "../consts";
import { Goods } from "../models/Goods";

export function downloadCoiCertificateWord(instance: Instance) {
	const parameters = instance.parameters ?? {};
	const issueNo = parameters.CertificateIssueNo;
	const data = Object.fromEntries(
		COI_CERTIFICATE_KEYS.map((key) => {
			const value = parameters[key];
			return [
				key,
				key.includes("Date") && typeof value === "string"
					? value.replaceAll("/", "-") || "-"
					: value ?? "-",
			];
		}),
	);
	const goods = (parameters.Goods ?? []) as Goods;

	docxGenerator({
		instanceId: instance.id,
		withCompanySeal: Boolean(instance.parameters?.CertificateIssueNo && instance.parameters?.CertificateIssueDate),
		docxPath: "/docx/inspection/coi/Certificate.docx",
		outPutFileName: certificateFilename(instance.caseNo, instance.processKey, !issueNo),
		data: {
			...data,
			caseNo: instance.caseNo,
			CertificateIssueNo: issueNo ? `apk${issueNo}` : "-",
			Goods: goods.map((item, index) => ({
				i: index + 1,
				q: item.qty,
				pu: item.packingOrUnit,
				nw: item.netWeight,
				gw: item.grossWeight,
				d: item.description,
				c: item.customTariffNoOrHsCode,
				do: item.document,
			})),
		},
	});
}
