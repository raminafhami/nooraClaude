import { getInspectionQrCode } from "@/inspection/shared/utils/getInspectionQrCode";

function getLetterQrCode(publicUrl: string): Promise<string> {
	return getInspectionQrCode(publicUrl, { margin: 4, scale: 6 });
}

export { getLetterQrCode };
