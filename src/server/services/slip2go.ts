import "server-only";
import { cols } from "../db";
import type { OrderDoc, SlipCheck } from "../types";
import { getIntegration } from "./integrations";
import { readSlipFile } from "./storage";

/**
 * ตรวจสลิปโอนเงินกับ Slip2Go (POST {apiUrl}/api/verify-slip/qr-image/info, multipart: file + payload)
 * เงื่อนไขที่ส่งไปตรวจ: ยอดต้องตรงกับออเดอร์เป๊ะ + ห้ามสลิปซ้ำ (ตรวจซ้ำไม่คิดค่าบริการ)
 * ไม่ throw — ตรวจไม่ได้จะคืน status "error" เพื่อให้แอดมินตรวจเองแทน
 */

const TIMEOUT_MS = 20_000;

export async function slip2goConfig() {
  const c = await getIntegration("slip2go");
  const apiUrl = c.apiUrl?.trim().replace(/\/+$/, "");
  return { ready: Boolean(apiUrl && c.secretKey), apiUrl, secretKey: c.secretKey, autoConfirm: c.autoConfirm !== "off" };
}

/** ข้อความภาษาไทยของรหัสผลลัพธ์ (ตามเอกสาร Slip2Go) */
const MESSAGES: Record<string, string> = {
  "200401": "บัญชีผู้รับในสลิปไม่ตรงกับร้าน",
  "200402": "ยอดโอนในสลิปไม่ตรงกับยอดออเดอร์",
  "200403": "วันเวลาโอนไม่ตรงเงื่อนไข",
  "200404": "ไม่พบสลิปนี้ในระบบธนาคาร (อาจเป็นสลิปปลอมหรืออ่านไม่ได้)",
  "200406": "ไม่รองรับ QR ในสลิปนี้",
  "200500": "สลิปน่าจะถูกดัดแปลง/ปลอม",
  "200501": "สลิปนี้เคยถูกใช้แล้ว (สลิปซ้ำ)",
  "200502": "ธนาคารตอบกลับผิดพลาด ลองตรวจอีกครั้ง",
  "400002": "ไฟล์สลิปอ่านไม่ได้",
  "401004": "แพ็กเกจ Slip2Go หมดอายุ",
  "401005": "โทเค็น Slip2Go ไม่พอ",
  "401006": "เครดิต Slip2Go ไม่พอ",
};
/** รหัสที่เป็นปัญหาฝั่งระบบ/บัญชี ไม่ใช่ตัวสลิป — ให้ถือว่า “ตรวจไม่ได้” */
const SYSTEM_CODES = new Set(["200502", "400400", "400409", "401001", "401002", "401003", "401004", "401005", "401006", "401007", "429000", "500500", "500503"]);

type VerifyBody = {
  code?: string;
  message?: string;
  data?: {
    transRef?: string;
    dateTime?: string;
    amount?: number;
    sender?: { account?: { name?: string } };
    receiver?: { account?: { name?: string } };
  };
};

export async function checkSlip(order: Pick<OrderDoc, "_id" | "total" | "payment">): Promise<SlipCheck> {
  const checkedAt = new Date();
  const err = (message: string, code?: string): SlipCheck => ({ status: "error", code, message, checkedAt });

  const cfg = await slip2goConfig();
  if (!cfg.ready) return err("ยังไม่ได้ตั้งค่า Slip2Go");
  if (!order.payment.slipKey) return err("ไม่มีไฟล์สลิป");

  try {
    const file = await readSlipFile(order.payment.slipKey);
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(file.body)], { type: file.type }), `slip.${file.type.includes("png") ? "png" : "jpg"}`);
    form.append("payload", JSON.stringify({ checkDuplicate: true, checkAmount: { type: "eq", amount: String(order.total) } }));

    const res = await fetch(`${cfg.apiUrl}/api/verify-slip/qr-image/info`, {
      method: "POST",
      headers: { Authorization: `Bearer ${cfg.secretKey}` },
      body: form,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = (await res.json().catch(() => ({}))) as VerifyBody;
    const code = body.code;
    if (!code) return err(`Slip2Go ตอบกลับไม่ถูกต้อง (HTTP ${res.status})`);

    const d = body.data;
    const detail = {
      code,
      transRef: d?.transRef,
      amount: d?.amount,
      paidAt: d?.dateTime ? new Date(d.dateTime) : undefined,
      senderName: d?.sender?.account?.name,
      receiverName: d?.receiver?.account?.name,
      checkedAt,
    };
    // 200200 = ผ่านทุกเงื่อนไข · 200000 = พบสลิป (เราส่งเงื่อนไขไปเสมอ จึงไม่ถือว่าผ่านเอง ถ้าไม่ใช่ 200200)
    if (code === "200200") return { status: "valid", message: "สลิปถูกต้อง ยอดตรง ไม่ซ้ำ", ...detail };
    if (code === "200000") return { status: "error", message: "พบสลิปในระบบธนาคาร แต่ Slip2Go ไม่ยืนยันเงื่อนไข — กรุณาตรวจเอง", ...detail };
    if (SYSTEM_CODES.has(code)) return { status: "error", message: MESSAGES[code] ?? body.message ?? "ตรวจสลิปไม่สำเร็จ", ...detail };
    return { status: "invalid", message: MESSAGES[code] ?? body.message ?? "สลิปไม่ผ่านการตรวจ", ...detail };
  } catch (e) {
    return err(e instanceof Error && e.name === "TimeoutError" ? "Slip2Go ตอบช้าเกินไป" : "เชื่อมต่อ Slip2Go ไม่ได้");
  }
}

/** กันสลิปใบเดียวใช้กับหลายออเดอร์ (เผื่อ Slip2Go ไม่ได้เปิดเช็กซ้ำ) */
export async function isTransRefUsed(transRef: string, exceptOrderNo: string) {
  const { orders } = await cols();
  return Boolean(await orders.findOne({ _id: { $ne: exceptOrderNo }, "payment.slipCheck.transRef": transRef, "payment.slipCheck.status": "valid" }, { projection: { _id: 1 } }));
}
