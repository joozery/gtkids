/** ค่าธรรมเนียมเก็บเงินปลายทาง = % ของ (ค่าสินค้า + ค่าส่ง) ปัดขึ้นเป็นบาทเต็ม */
export function codFeeFor(base: number, percent: number) {
  if (!(percent > 0) || !(base > 0)) return 0;
  return Math.ceil((base * percent) / 100 - 1e-9);
}

/** แสดง % ไม่ให้มีทศนิยมเกินจำเป็น (3 → "3", 2.5 → "2.5") */
export const fmtPercent = (p: number) => String(Math.round(p * 100) / 100);
