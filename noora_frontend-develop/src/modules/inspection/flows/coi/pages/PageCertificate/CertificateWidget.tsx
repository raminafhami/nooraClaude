"use client";

import { memo, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { AlertDescription } from "@/components/ui/alert";
import { DestructiveAlert } from "@/components/ui/alert/destructive-alert";
import { Button } from "@/components/ui/button";
import { useInspectionContext } from "@/inspection/context/InspectionContext";
import { useLoadInspectionData } from "@/inspection/hooks/useLoadInspectionData";
import { useInspectionQrCode } from "@/inspection/shared/hooks/useInspectionQrCode";
import { downloadInspectionCertificate } from "@/inspection/shared/utils/downloadInspectionCertificate";
import { generateInspectionCertificate } from "@/inspection/shared/utils/generateInspectionCertificate";
import { Head } from "@/ui/Head";
import { Loading } from "@/ui/Loader";

import { COI_CERTIFICATE_KEYS, COI_CERTIFICATE_TEMPLATE } from "../../consts";
import { downloadCoiCertificateWord } from "../../utils/downloadCertificateWord";

const fields = COI_CERTIFICATE_KEYS.map((id) => ({ id, optional: true }));
const template = { keys: COI_CERTIFICATE_KEYS, template: COI_CERTIFICATE_TEMPLATE };

function CertificateWidget() {
	const { instance } = useInspectionContext();
	const { isLoading, errorMessage } = useLoadInspectionData(true, fields);
	const qrCode = useInspectionQrCode(instance);
	const [content, setContent] = useState("");
	const [error, setError] = useState(false);
	const [isDownloading, setDownloading] = useState(false);
	const iframe = useRef<HTMLIFrameElement>(null);
	const isIssued = Boolean(
		instance.parameters?.CertificateIssueNo && instance.parameters?.CertificateIssueDate,
	);

	useEffect(() => {
		if (isLoading || errorMessage) return;
		let active = true;
		setError(false);
		generateInspectionCertificate(instance, { ...template, qrCode })
			.then((html) => { if (active) setContent(html); })
			.catch(() => { if (active) setError(true); });
		return () => { active = false; };
	}, [instance, qrCode, isLoading, errorMessage]);

	async function downloadPdf() {
		setDownloading(true);
		try {
			await downloadInspectionCertificate(instance, { ...template, qrCode });
		} catch {
			toast.error("دانلود PDF گواهی انجام نشد.");
		} finally {
			setDownloading(false);
		}
	}

	if (isLoading) return <Loading size="sm">در حال دریافت اطلاعات...</Loading>;
	if (error || errorMessage) {
		return <DestructiveAlert><AlertDescription>{errorMessage || "پیش‌نمایش گواهی دریافت نشد."}</AlertDescription></DestructiveAlert>;
	}

	return (
		<div className="min-w-0 space-y-6">
			<Head.Root><Head.Title text={isIssued ? "گواهی" : "پیش‌نویس گواهی"} /></Head.Root>
			<iframe
				className="block h-[32rem] w-a4-portrait max-w-full rounded-xl border border-gray-200"
				srcDoc={content}
				ref={iframe}
				title="پیش‌نمایش گواهی COI"
			/>
			<div className="flex flex-wrap gap-2">
				<Button type="button" disabled={!content || isDownloading || (isIssued && !qrCode)} onClick={downloadPdf}>دانلود PDF</Button>
				<Button type="button" disabled={!content} onClick={() => downloadCoiCertificateWord(instance)}>دانلود Word</Button>
				<Button type="button" disabled={!content || (isIssued && !qrCode)} onClick={() => iframe.current?.contentWindow?.print()}>پرینت</Button>
			</div>
		</div>
	);
}

export default memo(CertificateWidget);
