export type ProductRow = {
  slug: string;
  name: string;
  category: string;
  image: string;
  imageCount: number;
  badge?: "ขายดี" | "แนะนำ" | "ใหม่";
  bestSeller: boolean;
  active: boolean;
  variantCount: number;
  stock: number;
  lowStockCount: number;
  outCount: number;
  minPrice: number;
  maxPrice: number;
  onSale: boolean;
  colors: string[];
  sizes: string[];
  createdAt: string;
  updatedAt: string;
};

export type StatusFilter = "all" | "active" | "hidden" | "attention";
export type SortKey = "default" | "updated" | "name" | "price-asc" | "price-desc" | "stock-asc";
export type ViewMode = "grid" | "list";

export const SORTS: { value: SortKey; label: string }[] = [
  { value: "default", label: "ลำดับหน้าร้าน" },
  { value: "updated", label: "แก้ไขล่าสุด" },
  { value: "name", label: "ชื่อ ก–ฮ" },
  { value: "price-asc", label: "ราคาต่ำ → สูง" },
  { value: "price-desc", label: "ราคาสูง → ต่ำ" },
  { value: "stock-asc", label: "สต็อกน้อยก่อน" },
];

/** สถานะสต็อกรวมของสินค้า */
export function stockLevel(p: ProductRow): "none" | "out" | "low" | "ok" {
  if (p.variantCount === 0) return "none";
  if (p.stock <= 0) return "out";
  if (p.outCount > 0 || p.lowStockCount > 0) return "low";
  return "ok";
}

export const needsAttention = (p: ProductRow) => stockLevel(p) !== "ok";

export function matchesStatus(p: ProductRow, f: StatusFilter) {
  if (f === "active") return p.active;
  if (f === "hidden") return !p.active;
  if (f === "attention") return needsAttention(p);
  return true;
}

export function matchesQuery(p: ProductRow, q: string) {
  if (!q) return true;
  const hay = `${p.name} ${p.slug} ${p.colors.join(" ")} ${p.sizes.join(" ")}`.toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .every((w) => hay.includes(w));
}

const collator = new Intl.Collator("th");
export function sortRows(rows: ProductRow[], key: SortKey) {
  if (key === "default") return rows;
  const out = [...rows];
  switch (key) {
    case "updated":
      return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    case "name":
      return out.sort((a, b) => collator.compare(a.name, b.name));
    case "price-asc":
      return out.sort((a, b) => a.minPrice - b.minPrice);
    case "price-desc":
      return out.sort((a, b) => b.maxPrice - a.maxPrice);
    case "stock-asc":
      return out.sort((a, b) => a.stock - b.stock);
  }
}

/** "90–130" หรือ "90, 100 +3" */
export function summarizeSizes(sizes: string[]) {
  if (sizes.length <= 3) return sizes.join(", ");
  return `${sizes[0]}–${sizes.at(-1)}`;
}
