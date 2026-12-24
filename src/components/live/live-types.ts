export type Product = { slug: string; name: string; image: string; variants: { sku: string; color: string; pattern?: string; size: string; price: number }[] };
export type Basket = { sku: string; qty: number }[];
export type Live = {
  id: string;
  title: string;
  description: string;
  status: "idle" | "live" | "ended";
  sourceUrl: string;
  basket: Basket;
  featuredSku: string | null;
  streamKey: string;
  ingestUrl: string;
  whipUrl: string;
  playback: { type: string; src: string } | null;
  startedAt: string | null;
};
export type Draft = { title: string; description: string; sourceUrl: string; basket: Basket; featuredSku: string };

export const STATUS = { idle: { label: "ยังไม่เริ่ม", color: "gray" }, live: { label: "กำลังไลฟ์", color: "red" }, ended: { label: "จบแล้ว", color: "gray" } } as const;
export const blank: Draft = { title: "", description: "", sourceUrl: "", basket: [], featuredSku: "" };
export const toDraft = (l: Live): Draft => ({ title: l.title, description: l.description, sourceUrl: l.sourceUrl, basket: l.basket, featuredSku: l.featuredSku ?? "" });
export const vLabel = (v: Product["variants"][number]) => `${v.color}${v.pattern ? `/${v.pattern}` : ""} · ${v.size}`;
