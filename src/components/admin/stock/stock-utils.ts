import type { StockItem } from "./types";

export type StockLevel = "out" | "low" | "ok";
export type StockFilter = "all" | "low" | "out";

export const levelOf = (i: Pick<StockItem, "stock" | "lowStock">): StockLevel =>
  i.stock <= 0 ? "out" : i.stock <= i.lowStock ? "low" : "ok";

export const levelLabel: Record<StockLevel, string> = { out: "หมด", low: "ใกล้หมด", ok: "ปกติ" };
export const levelColor = { out: "red", low: "amber", ok: "green" } as const;

export type ProductGroup = {
  productId: string;
  name: string;
  image: string;
  items: StockItem[];
  total: number;
  worst: StockLevel;
};

const rank: Record<StockLevel, number> = { out: 0, low: 1, ok: 2 };

/** จัดกลุ่ม SKU ตามสินค้า — สินค้าที่มีรายการหมด/ใกล้หมดขึ้นก่อน */
export function groupByProduct(items: StockItem[]): ProductGroup[] {
  const map = new Map<string, ProductGroup>();
  for (const i of items) {
    const g = map.get(i.productId) ?? { productId: i.productId, name: i.name, image: i.image, items: [], total: 0, worst: "ok" as StockLevel };
    g.items.push(i);
    g.total += Math.max(0, i.stock);
    if (rank[levelOf(i)] < rank[g.worst]) g.worst = levelOf(i);
    map.set(i.productId, g);
  }
  return [...map.values()].sort((a, b) => rank[a.worst] - rank[b.worst] || a.name.localeCompare(b.name, "th"));
}

export function matches(i: StockItem, q: string) {
  if (!q) return true;
  const s = q.toLowerCase();
  return [i.sku, i.name, i.color, i.pattern ?? "", i.size].some((v) => v.toLowerCase().includes(s));
}
