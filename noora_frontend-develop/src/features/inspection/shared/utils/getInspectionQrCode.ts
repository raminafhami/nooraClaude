import QRCode from "qrcode";

function getInspectionQrCode(
	publicUrl: string,
	options: QRCode.QRCodeToDataURLOptions = { width: 96, margin: 2 },
): Promise<string> {
	return QRCode.toDataURL(publicUrl, options);
}

export { getInspectionQrCode };
