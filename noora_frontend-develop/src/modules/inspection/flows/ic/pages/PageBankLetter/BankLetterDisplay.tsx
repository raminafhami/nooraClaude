import { memo, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { AlertDescription } from "@/components/ui/alert";
import { DestructiveAlert } from "@/components/ui/alert/destructive-alert";
import { Button } from "@/components/ui/button";
import docxGenerator from "@/docx/docxGenerator";
import {
	getTemplatePdf,
	getTemplateString,
} from "@/felo/templates/services/getTemplateString";
import { Select } from "@/form/select";
import { useInspectionContext } from "@/inspection/context/InspectionContext";
import { Head } from "@/ui/Head";
import { Loading } from "@/ui/Loader";
import downloadBlob from "@/utils/downloadBlob";
import { formatBankBranch } from "@/utils/string/formatBankBranch";
import { letterDate } from "./letterDate";
import { toFarsiNum } from "@/utils/string/toFarsiNum";

import { BankLetterType, bankLetterTypes } from "../../models/BankLetterType";
import { ids } from "../../models/Ids";
import { bankLetterKeys } from "./PageBankLetter";

function initialLetterType(
	inspectionMethod: string | null | undefined,
): BankLetterType {
	if (inspectionMethod === "destination") {
		return BankLetterType.Destination;
	}
	// Default to source when method is missing/unknown so preview + downloads show.
	return BankLetterType.Source;
}

export const BankLetterDisplay = memo(function BankLetterDisplay({
	canExport,
}: {
	canExport: boolean;
}): JSX.Element {
	const { instance } = useInspectionContext();
	const { [ids.inspectionMethod]: inspectionMethod } = instance.parameters;

	const [error, setError] = useState<string | null>(null);
	const [isLoading, setLoading] = useState<boolean>(true);
	const [isDownloading, setDownloading] = useState(false);
	const [letterType, setLetterType] = useState<BankLetterType>(() =>
		initialLetterType(inspectionMethod),
	);
	const [withDesign, setWithDesign] = useState(false);
	const [content, setContent] = useState<string>("");

	const templateName = `inspection/ic/BankLetter${
		letterType === BankLetterType.Source ? "Source" : "Destination"
	}`;
	const outputFilename = `${instance.caseNo} Bank Letter${withDesign ? " Atieh" : ""}`;

	const iframeRef = useRef<HTMLIFrameElement | null>(null);

	useEffect(() => {
		let active = true;
		setLoading(true);
		setError(null);
		setContent("");
		getTemplateString(instance.id, `${templateName}.html`, bankLetterKeys, false, withDesign)
			.then((html) => {
				if (!html?.trim()) throw new Error("Empty bank letter preview");
				if (active) setContent(html);
			})
			.catch((err) => {
				if (active) {
					console.error(err);
					setError("پیش‌نمایش نامه دریافت نشد.");
				}
			})
			.finally(() => {
				if (active) setLoading(false);
			});
		return () => {
			active = false;
		};
	}, [instance, templateName, withDesign]);

	async function downloadPdf() {
		setDownloading(true);
		try {
			const blob = await getTemplatePdf(
				instance.id,
				`${templateName}.html`,
				bankLetterKeys,
				withDesign,
			);
			if (blob.type !== "application/pdf" || !blob.size) {
				throw new Error("Invalid bank letter PDF");
			}
			downloadBlob({ blob, filename: `${outputFilename}.pdf` });
		} catch (err) {
			console.error(err);
			toast.error("دانلود PDF نامه انجام نشد.");
		} finally {
			setDownloading(false);
		}
	}

	const downloadWord = () => {
		const goodsDescriptions =
			typeof instance.parameters[ids.goodsDescriptions] === "string"
				? instance.parameters[ids.goodsDescriptions]
				: "";
		const goodsCustomTariffNos =
			typeof instance.parameters[ids.goodsCustomTariffNos] === "string"
				? instance.parameters[ids.goodsCustomTariffNos]
				: "";

		const wordBankLetterData = {
			date: toFarsiNum(letterDate(instance.parameters[ids.bankLetterDate])),
			WithLetterhead: withDesign,
			caseNo: `${toFarsiNum(instance.caseNo)}/۱`,
			bankName: instance.parameters[ids.bankName],
			bankBranch: formatBankBranch(instance.parameters[ids.bankBranch]),
			goodsDescriptions: goodsDescriptions.split(",").join("، "),
			goodsCustomTariffNos: goodsCustomTariffNos.split(",").join("، "),
			goodsLength: goodsDescriptions.split(",").length > 1 ? " های" : "",
			buyer: instance.parameters[ids.buyer]?.name || "",
				proformaDate: instance.parameters[ids.proformaDate] ?? "",
				proformaNo: instance.parameters[ids.proformaNo] ?? "",
				registrationOrderNo:
					toFarsiNum(instance.parameters[ids.registrationOrderNo]) ?? "",
				registrationOrderDate:
					toFarsiNum(instance.parameters[ids.registrationOrderDate]) ?? "",
		};

		docxGenerator({
			instanceId: instance.id,
			withCompanySeal: true,
			docxPath: `/docx/${templateName}.docx?v=atieh-letter-2`,
			outPutFileName: outputFilename,
			data: wordBankLetterData,
		});
	};

	return (
		<div className="min-w-0 space-y-6">
			<Head.Root>
				<Head.Title text="نامه پذیرش بانک" />
			</Head.Root>

			<div className="flex flex-wrap items-center gap-3">
				<label htmlFor="letterType">نوع نامه:</label>
				<div className="basis-48">
					<Select<BankLetterType>
						id="letterType"
						value={letterType}
						items={bankLetterTypes}
						onMutate={(v) => setLetterType(v || initialLetterType(inspectionMethod))}
					/>
				</div>
				<label className="flex items-center gap-2 cursor-pointer">
					<input
						type="checkbox"
						checked={withDesign}
						onChange={(event) => setWithDesign(event.target.checked)}
					/>
					با سربرگ آتیه
				</label>
			</div>
			{isLoading ? (
				<Loading size="sm">در حال دریافت پیش‌نمایش...</Loading>
			) : error ? (
				<DestructiveAlert>
					<AlertDescription>{error}</AlertDescription>
				</DestructiveAlert>
			) : (
				<iframe
					className="block h-[32rem] w-a4-portrait max-w-full rounded-xl border border-gray-200"
					title="پیش‌نمایش نامه پذیرش بانک"
					ref={iframeRef}
					srcDoc={content}
				/>
			)}
			<div className="flex flex-wrap gap-2">
				<Button
					type="button"
					disabled={!canExport || isDownloading}
					onClick={downloadPdf}
				>
					{isDownloading ? "در حال دریافت PDF..." : "دانلود PDF"}
				</Button>
				<Button type="button" disabled={!canExport} onClick={downloadWord}>
					دانلود Word
				</Button>
				<Button
					type="button"
					disabled={!canExport || !content || isLoading}
					onClick={() => iframeRef.current?.contentWindow?.print()}
				>
					پرینت نامه
				</Button>
			</div>
		</div>
	);
});
