import "server-only";
import generatePayload from "promptpay-qr";
import QRCode from "qrcode";

/** QR พร้อมเพย์แบบระบุยอดเงิน (SVG) */
export async function promptpayQrSvg(promptpayId: string, amount: number) {
  const payload = generatePayload(promptpayId, { amount });
  return QRCode.toString(payload, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
}

export async function qrSvg(text: string) {
  return QRCode.toString(text, { type: "svg", margin: 0, errorCorrectionLevel: "M" });
}
