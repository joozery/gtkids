export type CodFeeConfig = { feeMode: "percent" | "fixed"; feePercent: number; feeFixed: number };

/**
 * ค่าธรรมเนียมเก็บเงินปลายทาง
 * - percent: % ของ (ค่าสินค้า + ค่าส่ง) ปัดขึ้นเป็นบาทเต็ม
 * - fixed: จำนวนเงินคงที่ต่อออเดอร์
 */
export function codFeeFor(base: number, cod: CodFeeConfig) {
  if (!(base > 0)) return 0;
  if (cod.feeMode === "fixed") return Math.max(0, Math.round(cod.feeFixed || 0));
  if (!(cod.feePercent > 0)) return 0;
  return Math.ceil((base * cod.feePercent) / 100 - 1e-9);
}

/** แสดง % ไม่ให้มีทศนิยมเกินจำเป็น (3 → "3", 2.5 → "2.5") */
export const fmtPercent = (p: number) => String(Math.round(p * 100) / 100);

/** ป้ายที่ลูกค้าเห็นตอนเลือก COD เช่น "+3%" / "+฿30" */
export function codFeeBadge(cod: CodFeeConfig) {
  if (cod.feeMode === "fixed") return cod.feeFixed > 0 ? `+฿${Math.round(cod.feeFixed)}` : "ไม่มีค่าธรรมเนียม";
  return cod.feePercent > 0 ? `+${fmtPercent(cod.feePercent)}%` : "ไม่มีค่าธรรมเนียม";
}
