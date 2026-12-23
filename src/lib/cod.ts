export type CodTier = { from: number; mode: "percent" | "fixed"; percent: number; fixed: number };

export type CodFeeConfig = {
  feeMode: "percent" | "fixed";
  feePercent: number;
  feeFixed: number;
  /** อัตราตามช่วงยอด: ยอดตั้งแต่ `from` ขึ้นไปใช้อัตราของช่วงนั้น (ต่ำกว่าช่วงแรกใช้อัตราหลัก) */
  tiers?: CodTier[];
};

type Rate = { mode: "percent" | "fixed"; percent: number; fixed: number };

const sortedTiers = (cod: CodFeeConfig) => [...(cod.tiers ?? [])].filter((t) => t.from > 0).sort((a, b) => a.from - b.from);

/** อัตราที่ใช้กับยอด base: ช่วงสูงสุดที่ base ถึงเกณฑ์ ไม่เช่นนั้นอัตราหลัก */
function rateFor(base: number, cod: CodFeeConfig): Rate {
  let r: Rate = { mode: cod.feeMode, percent: cod.feePercent, fixed: cod.feeFixed };
  for (const t of sortedTiers(cod)) if (base >= t.from) r = t;
  return r;
}

/**
 * ค่าธรรมเนียมเก็บเงินปลายทาง
 * - percent: % ของ (ค่าสินค้า + ค่าส่ง) ปัดขึ้นเป็นบาทเต็ม
 * - fixed: จำนวนเงินคงที่ต่อออเดอร์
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

/** ป้ายที่ลูกค้าเห็นตอนเลือก COD เช่น "+3%" — มีหลายช่วงและรู้ยอดแล้วจะแสดงอัตราของยอดนั้น ไม่รู้ยอดแสดงเป็นช่วง "+3% – +5%" */
export function codFeeBadge(cod: CodFeeConfig, base?: number) {
  const one = (r: Rate) => (rateText(r) === "ฟรี" ? "ไม่มีค่าธรรมเนียม" : `+${rateText(r)}`);
  const tiers = sortedTiers(cod);
  if (!tiers.length) return one(rateFor(0, cod));
  if (base && base > 0) return one(rateFor(base, cod));
  const all = [rateFor(0, cod), ...tiers].map(rateText);
  const uniq = all.filter((x, i) => all.indexOf(x) === i).map((x) => (x === "ฟรี" ? x : `+${x}`));
  return uniq.join(" / ");
}

/** คำอธิบายอัตราตามช่วงยอด สำหรับหน้าชำระเงิน (ว่างถ้าไม่มีหลายช่วง) */
export function codTierNote(cod: CodFeeConfig) {
  const tiers = sortedTiers(cod);
  if (!tiers.length) return "";
  const fmt = (n: number) => `฿${n.toLocaleString("th-TH")}`;
  const parts = [`ต่ำกว่า ${fmt(tiers[0].from)} ${rateText(rateFor(0, cod))}`];
  tiers.forEach((t, i) => {
    const next = tiers[i + 1];
    parts.push(`${fmt(t.from)}${next ? `–${fmt(next.from - 1)}` : " ขึ้นไป"} ${rateText(t)}`);
  });
  return `ค่าธรรมเนียมตามยอด: ${parts.join(" · ")}`;
}
