import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { socials as defaultSocials, type Social } from "@/lib/site";
import { cols, isDbConfigured } from "../db";
import { toCategory, toDetail, toSummary } from "../services/catalog";
import { getSettings, toPublicSettings, defaultSettings } from "../services/settings";
import type { Category, ProductDetail, ProductSummary, PublicSettings } from "@/lib/types";

/**
 * ข้อมูลหน้าร้าน (cache ด้วย "use cache")
 * หลังบ้านเรียก revalidateTag("catalog" | "settings") ทุกครั้งที่แก้ไข
 * จำนวนสต็อกไม่อยู่ใน cache — หน้าเว็บดึงสดจาก /api/products/:slug/stock
 */
export const CATALOG_TAG = "catalog";
export const SETTINGS_TAG = "settings";

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  if (!isDbConfigured()) return [];
  const { categories } = await cols();
  return (await categories.find().sort({ sort: 1 }).toArray()).map(toCategory);
}

export async function getProducts(): Promise<ProductSummary[]> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  if (!isDbConfigured()) return [];
  const { products, variants } = await cols();
  const ps = await products.find({ active: true }).sort({ sort: 1 }).toArray();
  const vs = await variants.find({ productId: { $in: ps.map((p) => p._id) }, active: true }).toArray();
  return ps.flatMap((p) => toSummary(p, vs.filter((v) => v.productId === p._id)) ?? []);
}

export async function getProduct(slug: string): Promise<ProductDetail | null> {
  "use cache";
  cacheTag(CATALOG_TAG);
  cacheLife("hours");
  if (!isDbConfigured()) return null;
  const { products, variants } = await cols();
  const p = await products.findOne({ _id: slug, active: true });
  if (!p) return null;
  return toDetail(p, await variants.find({ productId: slug }).toArray());
}

/** การตั้งค่าที่ไม่ขึ้นกับเวลา (ไซส์ FAQ ค่าส่ง) — สถานะเปิด/ปิดร้านต้องถาม /api/store สด */
export async function getStoreContent(): Promise<Pick<PublicSettings, "sizeChart" | "faq" | "shippingFee" | "freeShippingMin" | "storefront" | "payment">> {
  "use cache";
  cacheTag(SETTINGS_TAG);
  cacheLife("hours");
  const s = isDbConfigured() ? toPublicSettings(await getSettings(true)) : toPublicSettings({ ...defaultSettings, updatedAt: new Date(0) });
  return { sizeChart: s.sizeChart, faq: s.faq, shippingFee: s.shippingFee, freeShippingMin: s.freeShippingMin, storefront: s.storefront, payment: s.payment };
}

/** ช่องทางโซเชียลของร้าน (ค่าจากหลังบ้าน ทับค่าเริ่มต้นใน site.ts) */
export async function getSocials(): Promise<Social[]> {
  const { storefront } = await getStoreContent();
  return defaultSocials.map((d) => {
    const o = storefront.socials[d.id];
    return { ...d, handle: o?.handle || d.handle, href: o ? o.href || undefined : d.href };
  });
}

