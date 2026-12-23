import type { ContactChannel, OrderStatus } from "@/lib/types";

export type OrderRow = {
  orderNo: string;
  customer: string;
  phone: string;
  contact: ContactChannel;
  itemCount: number;
  items: { name: string; image: string; size: string; color: string; qty: number }[];
  total: number;
  status: OrderStatus;
  paymentMethod: "promptpay" | "bank" | "cod";
  hasSlip: boolean;
  expiresAt?: string;
  carrier?: string;
  trackingNo?: string;
  createdAt: string;
};

const TZ = "Asia/Bangkok";
const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });

/** หัวข้อกลุ่มวัน: วันนี้ / เมื่อวาน / วันที่ */
export function dayLabel(iso: string, now = new Date()) {
  const d = new Date(iso);
  const k = dayKey(d);
  if (k === dayKey(now)) return "วันนี้";
  if (k === dayKey(new Date(now.getTime() - 86_400_000))) return "เมื่อวาน";
  return d.toLocaleDateString("th-TH", { weekday: "short", day: "numeric", month: "short", year: "2-digit", timeZone: TZ });
}

export const timeOf = (iso: string) => new Date(iso).toLocaleTimeString("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: TZ });

const SOLD: OrderStatus[] = ["paid", "packing", "shipped", "delivered"];

export function groupByDay(rows: OrderRow[]) {
  const out: { label: string; rows: OrderRow[]; total: number }[] = [];
  for (const r of rows) {
    const label = dayLabel(r.createdAt);
    let g = out[out.length - 1];
    if (!g || g.label !== label) out.push((g = { label, rows: [], total: 0 }));
    g.rows.push(r);
    if (SOLD.includes(r.status)) g.total += r.total;
  }
  return out;
}

/** เวลาที่เหลือก่อนหมดเวลาชำระ (นาที) */
export function minutesLeft(iso?: string, now = Date.now()) {
  if (!iso) return undefined;
  return Math.max(0, Math.ceil((new Date(iso).getTime() - now) / 60_000));
}

/** ขั้นตอนถัดไปที่แอดมินต้องทำ */
export const nextAction: Partial<Record<OrderStatus, string>> = {
  payment_review: "ตรวจสลิป",
  paid: "เริ่มแพ็ค",
  packing: "ใส่เลขพัสดุ",
};

export const contactLabel: Record<ContactChannel["type"], string> = { line: "LINE", facebook: "Facebook", phone: "โทร", other: "อื่นๆ" };
