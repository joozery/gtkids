import type { ProductSummary } from "./types";

export const sortOptions = {
  recommended: "แนะนำ",
  "price-asc": "ราคา: ต่ำ → สูง",
  "price-desc": "ราคา: สูง → ต่ำ",
} as const;

export type SortKey = keyof typeof sortOptions;

export type ProductQuery = { category?: string; q?: string; sort?: SortKey };

export function isSortKey(value: unknown): value is SortKey {
  return typeof value === "string" && value in sortOptions;
}

export function queryProducts(products: ProductSummary[], { category, q, sort = "recommended" }: ProductQuery) {
  const term = q?.trim().toLowerCase();
  const list = products.filter(
    (p) => (!category || p.category === category) && (!term || p.name.toLowerCase().includes(term)),
  );
  if (sort === "price-asc") return list.toSorted((a, b) => a.price - b.price);
  if (sort === "price-desc") return list.toSorted((a, b) => b.price - a.price);
  return list;
}
