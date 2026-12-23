type Rate = { mode: "percent" | "fixed"; percent: number; fixed: number };

export type CodFeeConfig = {
  feeMode: "percent" | "fixed";
  feePercent: number;
  feeFixed: number;
  /** อัตราแยกสำหรับยอดตั้งแต่ tierThreshold ขึ้นไป (ไม่เปิด = ใช้อัตราเดียว) */
  tierEnabled?: boolean;
  tierThreshold?: number;
  tierMode?: "percent" | "fixed";
  tierPercent?: number;
  tierFixed?: number;
};

const hasTier = (cod: CodFeeConfig) => !!cod.tierEnabled && (cod.tierThreshold ?? 0) > 0;

/** อัตราที่ใช้กับยอด base (ต่ำกว่าเกณฑ์ → อัตราหลัก, ตั้งแต่เกณฑ์ขึ้นไป → อัตราที่สอง) */
function rateFor(base: number, cod: CodFeeConfig): Rate {
  if (hasTier(cod) && base >= (cod.tierThreshold ?? 0)) {
    return { mode: cod.tierMode ?? "percent", percent: cod.tierPercent ?? 0, fixed: cod.tierFixed ?? 0 };
  }
  return { mode: cod.feeMode, percent: cod.feePercent, fixed: cod.feeFixed };
}

/**
 * ค่าธรรมเนียมเก็บเงินปลายทาง
 * - percent: % ของ (ค่าสินค้า + ค่าส่ง) ปัดขึ้นเป็นบาทเต็ม
 * - fixed: จำนวนเงินคงที่ต่อออเดอร์
 * - ถ้าเปิดอัตราตามยอด: ยอดตั้งแต่ tierThreshold ขึ้นไปใช้อัตราที่สอง
 */
export function codFeeFor(base: number, cod: CodFeeConfig) {
  if (!(base > 0)) return 0;
  const r = rateFor(base, cod);
  if (r.mode === "fixed") return Math.max(0, Math.round(r.fixed || 0));
  if (!(r.percent > 0)) return 0;
  return Math.ceil((base * r.percent) / 100 - 1e-9);
}

/** แสดง % ไม่ให้มีทศนิยมเกินจำเป็น (3 → "3", 2.5 → "2.5") */
export const fmtPercent = (p: number) => String(Math.round(p * 100) / 100);

const rateText = (r: Rate) =>
  r.mode === "fixed" ? (r.fixed > 0 ? `฿${Math.round(r.fixed)}` : "ฟรี") : r.percent > 0 ? `${fmtPercent(r.percent)}%` : "ฟรี";

/** ป้ายที่ลูกค้าเห็นตอนเลือก COD เช่น "+3%" / "+฿30" — ถ้ามีอัตราตามยอดและรู้ยอดแล้วจะแสดงอัตราของยอดนั้น */
export function codFeeBadge(cod: CodFeeConfig, base?: number) {
  const low: Rate = { mode: cod.feeMode, percent: cod.feePercent, fixed: cod.feeFixed };
  const one = (r: Rate) => (rateText(r) === "ฟรี" ? "ไม่มีค่าธรรมเนียม" : `+${rateText(r)}`);
  if (!hasTier(cod)) return one(low);
  if (base && base > 0) return one(rateFor(base, cod));
  const high = rateFor(Infinity, cod);
  return `+${rateText(low)} / +${rateText(high)}`.replace(/\+ฟรี/g, "ฟรี");
}

/** ข้อความอธิบายอัตราตามยอด สำหรับหน้าชำระเงิน (ว่างถ้าไม่ได้เปิด) */
export function codTierNote(cod: CodFeeConfig) {
  if (!hasTier(cod)) return "";
  const t = (cod.tierThreshold ?? 0).toLocaleString("th-TH");
  const low: Rate = { mode: cod.feeMode, percent: cod.feePercent, fixed: cod.feeFixed };
  return `ยอดต่ำกว่า ฿${t} ค่าธรรมเนียม ${rateText(low)} · ตั้งแต่ ฿${t} ขึ้นไป ${rateText(rateFor(Infinity, cod))}`;
}
