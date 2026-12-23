import type { SizeChart } from "@/lib/types";

/** แยกช่วงตัวเลข เช่น "80–90" / "80-90" → [80, 90] */
export function parseRange(v: string): [number, number] | null {
  const m = v.match(/(\d+(?:\.\d+)?)\s*[–\-~ถึง]+\s*(\d+(?:\.\d+)?)/);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

/** index ของแถวไซส์ที่ส่วนสูงอยู่ในช่วง (-1 = ไม่พบ) — เกินช่วงใช้ไซส์ที่ใกล้สุด */
export function matchSizeRow(chart: SizeChart, height: number): number {
  const col = chart.columns.findIndex((c) => c.includes("ส่วนสูง"));
  if (col < 0 || !(height > 0)) return -1;
  let match = -1;
  chart.rows.forEach((r, i) => {
    const range = parseRange(r[col] ?? "");
    if (range && height >= range[0] && height <= range[1]) match = i;
  });
  if (match === -1) {
    const last = parseRange(chart.rows.at(-1)?.[col] ?? "");
    const first = parseRange(chart.rows[0]?.[col] ?? "");
    if (last && height > last[1]) match = chart.rows.length - 1;
    else if (first && height < first[0]) match = 0;
  }
  return match;
}
