import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { AlertDescription } from "@/components/ui/alert";
import { DestructiveAlert } from "@/components/ui/alert/destructive-alert";
import { Button } from "@/components/ui/button";
import docxGenerator from "@/docx/docxGenerator";
import { getTemplateString } from "@/felo/templates/services/getTemplateString";
import { getTemplateUrl } from "@/felo/templates/services/getTemplateUrl";
import { Select } from "@/form/select";
import { useInspectionContext } from "@/inspection/context/InspectionContext";
import { Head } from "@/ui/Head";
import { toFarsiNum } from "@/utils/string/toFarsiNum";

import { BankLetterType, bankLetterTypes } from "../../models/BankLetterType";
import { ids } from "../../models/Ids";
import { EditBankLetter } from "./EditBankLetter";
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

export const BankLetterDisplay = memo(
	function BankLetterDisplay(): JSX.Element {
		const { instance } = useInspectionContext();
		const { [ids.inspectionMethod]: inspectionMethod } = instance.parameters;

		const [error, setError] = useState<string | null>(null);
		const [isLoading, setLoading] = useState<boolean>(true);
		const [letterType, setLetterType] = useState<BankLetterType>(() =>
			initialLetterType(inspectionMethod),
		);
		const [content, setContent] = useState<string>("");

		const letterUrl = useMemo(() => {
			return `inspection/ic/BankLetter${
				letterType === BankLetterType.Source ? "Source" : "Destination"
			}.html`;
		}, [letterType]);

		const iframeRef = useRef<HTMLIFrameElement | null>(null);

		const fetchTemplateContent = useCallback(async () => {
			try {
				setLoading(true);

				const content = await getTemplateString(instance.id, letterUrl, [
					...bankLetterKeys,
				]);

				if (content) {
					setContent(content);
				}
			} catch (err: any) {
				console.error(err);
				setError(err.message || "Something went wrong.");
			} finally {
				setLoading(false);
			}
		}, [instance.id, letterUrl]);

		const downloadWord = () => {
			const outputFilename = `${instance.caseNo} Bank Letter`;
			const goodsDescriptions =
				typeof instance.parameters[ids.goodsDescriptions] === "string"
					? instance.parameters[ids.goodsDescriptions]
					: "";
			const goodsCustomTariffNos =
				typeof instance.parameters[ids.goodsCustomTariffNos] === "string"
					? instance.parameters[ids.goodsCustomTariffNos]
					: "";

			const wordBankLetterData = {
				date: toFarsiNum(new Date().toLocaleDateString("fa-IR")),
				caseNo: `${toFarsiNum(instance.caseNo)}/۱`,
				bankName: instance.parameters[ids.bankName],
				bankBranch: toFarsiNum(instance.parameters[ids.bankBranch]),
				goodsDescriptions: goodsDescriptions.split(",").join("، "),
				goodsCustomTariffNos: goodsCustomTariffNos.split(",").join("، "),
				goodsLength: goodsDescriptions.split(",").length > 1 ? " های" : "",
				buyer: instance.parameters[ids.buyer]?.name || "",
				proformaDate: instance.parameters[ids.proformaDate],
				proformaNo: instance.parameters[ids.proformaNo],
				registrationOrderNo: instance.parameters[ids.registrationOrderNo],
				registrationOrderDate: instance.parameters[ids.registrationOrderDate],
			};

			if (letterType === "source") {
				docxGenerator({
					docxPath: "/docx/inspection/ic/BankLetterSource.docx",
					outPutFileName: outputFilename,
					data: wordBankLetterData,
				});
			}
			if (letterType === "destination") {
				docxGenerator({
					docxPath: "/docx/inspection/ic/BankLetterDestination.docx",
					outPutFileName: outputFilename,
					data: wordBankLetterData,
				});
			}
		};

		useEffect(() => {
			if (letterType) {
				fetchTemplateContent();
			}
		}, [instance, letterType, fetchTemplateContent]);

		return (
			<div className="flex flex-col gap-12 xl:flex-row xl:items-start">
				<div className="min-w-0 space-y-6">
					<Head.Root>
						<Head.Title text="نامه پذیرش بانک" />
					</Head.Root>

					<div className="flex items-center gap-x-3">
						<label htmlFor="letterType">نوع نامه:</label>
						<div className="sh basis-48">
							<Select<BankLetterType>
								id="letterType"
								value={letterType}
								items={bankLetterTypes}
								onMutate={(v) =>
									setLetterType(v || initialLetterType(inspectionMethod))
								}
							/>
						</div>
					</div>
					{isLoading ? (
						<div className="w-fit rounded-xl border-e-8 border-s-8 border-gray-200">
							<div className="overflow-hidden border border-gray-200">
								<div
									className={"h-[32rem] w-a4-portrait overflow-y-auto"}
								></div>
							</div>
						</div>
					) : error ? (
						<DestructiveAlert>
							<AlertDescription>{error}</AlertDescription>
						</DestructiveAlert>
					) : (
						<div className="space-y-6">
							<div className="w-fit rounded-xl border-e-8 border-s-8 border-gray-200">
								<div className="overflow-hidden border border-gray-200">
									<iframe
										className={"h-[32rem] w-a4-portrait overflow-y-auto"}
										ref={iframeRef}
										srcDoc={content}
									></iframe>
								</div>
							</div>

							<div className="flex gap-x-2">
								<Button
									type="button"
									onClick={() => {
										const link = document.createElement("a");
										link.href = getTemplateUrl(
											instance.id,
											letterUrl,
											[...bankLetterKeys],
											true,
										);
										link.click();
									}}
								>
									دانلود PDF
								</Button>
								<Button type="button" onClick={downloadWord}>
									دانلود Word
								</Button>
								<Button
									type="button"
									onClick={() => {
										iframeRef.current?.contentWindow?.print();
									}}
								>
									پرینت نامه
								</Button>
							</div>
						</div>
					)}
				</div>
				<div className="w-full shrink-0 xl:max-w-md">
					<EditBankLetter onUpdate={fetchTemplateContent} />
				</div>
			</div>
		);
	},
);
