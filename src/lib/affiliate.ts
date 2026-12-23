import type { OrderStatus, PaymentMethod } from "./types";

export type AffiliateRate = { mode: "percent" | "fixed"; percent: number; fixed: number };

/** ค่าคอมของออเดอร์ = % ของยอดสินค้า (ไม่รวมค่าส่ง/COD) ปัดลงเป็นบาทเต็ม หรือจำนวนเงินคงที่ต่อออเดอร์ */
export function commissionFor(subtotal: number, rate: AffiliateRate) {
  if (!(subtotal > 0)) return 0;
  if (rate.mode === "fixed") return Math.max(0, Math.round(rate.fixed || 0));
  return Math.max(0, Math.floor((subtotal * (rate.percent || 0)) / 100 + 1e-9));
}

export const rateText = (r: AffiliateRate) =>
  r.mode === "fixed" ? `฿${Math.round(r.fixed)} ต่อออเดอร์` : `${Math.round(r.percent * 100) / 100}%`;

/**
 * สถานะค่าคอมของออเดอร์
 * - pending: ยังไม่ถึงเงื่อนไขนับคอม (รอชำระ / COD ที่ยังไม่ส่ง)
 * - approved: นับคอมแล้ว รอร้านจ่าย
 * - paid: จ่ายคอมแล้ว
 * - void: ออเดอร์ยกเลิก/หมดเวลา — ไม่ได้คอม
 * เงื่อนไข: โอนเงิน = ชำระแล้ว · เก็บเงินปลายทาง = จัดส่งแล้ว (เงินยังไม่เข้าจนกว่าจะส่ง)
 */
export type CommissionState = "pending" | "approved" | "paid" | "void";

export function commissionState(o: { status: OrderStatus; method: PaymentMethod; paidAt?: Date | string | null }): CommissionState {
  if (o.status === "cancelled" || o.status === "expired") return "void";
  if (o.paidAt) return "paid";
  const ok = o.method === "cod" ? ["shipped", "delivered"] : ["paid", "packing", "shipped", "delivered"];
  return ok.includes(o.status) ? "approved" : "pending";
}

export const commissionLabel: Record<CommissionState, string> = {
  pending: "รอเงื่อนไข",
  approved: "รอจ่ายคอม",
  paid: "จ่ายแล้ว",
  void: "ไม่ได้คอม",
};
export const commissionColor: Record<CommissionState, "amber" | "blue" | "green" | "gray"> = {
  pending: "amber",
  approved: "blue",
  paid: "green",
  void: "gray",
};

/** รหัสนายหน้า: ตัวอักษรพิมพ์ใหญ่/ตัวเลข 3–20 ตัว (ใช้ใน URL ?ref=) */
export const REF_CODE_RE = /^[A-Z0-9]{3,20}$/;
