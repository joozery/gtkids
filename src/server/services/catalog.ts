import "server-only";
import { createHash } from "node:crypto";
import { cols } from "../db";
import { ApiError } from "../errors";
import type { CategoryDoc, ProductDoc, VariantDoc } from "../types";
import type { Category, ProductDetail, ProductSummary } from "@/lib/types";
import { setStock } from "./stock";
import { getSettings } from "./settings";

/* ---------- mapping สำหรับหน้าร้าน ---------- */

export function toCategory(c: CategoryDoc): Category {
  return { slug: c._id, name: c.name, image: c.image, sort: c.sort };
}

const uniq = <T,>(xs: T[]) => [...new Set(xs)];

export function toSummary(p: ProductDoc, vs: VariantDoc[]): ProductSummary | null {
  const active = vs.filter((v) => v.active).sort((a, b) => a.sort - b.sort);
  if (active.length === 0) return null;
  const cheapest = active.reduce((a, b) => (b.price < a.price ? b : a));
  return {
    slug: p._id,
    name: p.name,
    category: p.category,
    image: p.images[0] ?? "",
    price: cheapest.price,
    compareAt: cheapest.compareAt,
    badge: p.badge,
    bestSeller: p.bestSeller,
    colors: uniq(active.map((v) => v.color)),
    sizes: uniq(active.map((v) => v.size)),
  };
}

export function toDetail(p: ProductDoc, vs: VariantDoc[]): ProductDetail | null {
  const summary = toSummary(p, vs);
  if (!summary) return null;
  return {
    ...summary,
    description: p.description,
    images: p.images,
    variants: vs
      .filter((v) => v.active)
      .sort((a, b) => a.sort - b.sort)
      .map((v) => ({ sku: v._id, color: v.color, pattern: v.pattern, size: v.size, price: v.price, compareAt: v.compareAt })),
  };
}

/* ---------- หลังบ้าน ---------- */

export type VariantInput = {
  sku?: string;
  color: string;
  pattern?: string;
  size: string;
  price: number;
  compareAt?: number;
  stock: number;
  lowStock?: number;
  active: boolean;
};

export type ProductInput = {
  slug: string;
  name: string;
  description: string;
  category: string;
  images: string[];
  badge?: ProductDoc["badge"];
  bestSeller: boolean;
  active: boolean;
  variants: VariantInput[];
};

function autoSku(slug: string, v: Pick<VariantInput, "color" | "pattern" | "size">) {
  const h = createHash("sha1").update(`${v.color}|${v.pattern ?? ""}`).digest("hex").slice(0, 4).toUpperCase();
  const base = slug.replace(/[^a-z0-9]+/gi, "").slice(0, 10).toUpperCase() || "GT";
  return `${base}-${h}-${v.size.replace(/[^a-z0-9]+/gi, "").toUpperCase()}`;
}

export async function listProductsAdmin() {
  const { products, variants } = await cols();
  const [ps, vs] = await Promise.all([
    products.find().sort({ sort: 1, createdAt: -1 }).toArray(),
    variants.find().sort({ sort: 1 }).toArray(),
  ]);
  return ps.map((p) => {
    const own = vs.filter((v) => v.productId === p._id);
    const act = own.filter((v) => v.active);
    return {
      slug: p._id,
      name: p.name,
      category: p.category,
      image: p.images[0] ?? "",
      active: p.active,
      variantCount: act.length,
      stock: act.reduce((n, v) => n + v.stock, 0),
      lowStockCount: act.filter((v) => v.stock <= v.lowStock).length,
      minPrice: act.length ? Math.min(...act.map((v) => v.price)) : 0,
      updatedAt: p.updatedAt.toISOString(),
    };
  });
}

export async function getProductAdmin(slug: string) {
  const { products, variants } = await cols();
  const [p, vs] = await Promise.all([
    products.findOne({ _id: slug }),
    variants.find({ productId: slug }).sort({ sort: 1 }).toArray(),
  ]);
  if (!p) throw new ApiError(404, "not_found", "ไม่พบสินค้า");
  return {
    slug: p._id,
    name: p.name,
    description: p.description,
    category: p.category,
    images: p.images,
    badge: p.badge,
    bestSeller: p.bestSeller,
    active: p.active,
    variants: vs.map((v) => ({
      sku: v._id,
      color: v.color,
      pattern: v.pattern,
      size: v.size,
      price: v.price,
      compareAt: v.compareAt,
      stock: v.stock,
      lowStock: v.lowStock,
      active: v.active,
    })),
  };
}

/** สร้าง/แก้ไขสินค้าพร้อมตัวเลือก (สี/ลาย/ไซส์) — ตัวเลือกที่ถูกลบจะถูกปิดขาย (ไม่ลบจริง เพราะออเดอร์เก่าอ้างถึง) */
export async function saveProduct(input: ProductInput, opts: { isNew: boolean; by: string }) {
  const { products, variants, categories } = await cols();
  const settings = await getSettings();
  const now = new Date();

  if (!(await categories.findOne({ _id: input.category }))) throw new ApiError(400, "bad_category", "ไม่พบหมวดหมู่นี้");

  const existing = await products.findOne({ _id: input.slug });
  if (opts.isNew && existing) throw new ApiError(409, "slug_taken", "รหัสสินค้า (slug) นี้มีอยู่แล้ว");
  if (!opts.isNew && !existing) throw new ApiError(404, "not_found", "ไม่พบสินค้า");

  // ตรวจ SKU ซ้ำภายในฟอร์ม + กับสินค้าอื่น
  const withSku = input.variants.map((v) => ({ ...v, sku: (v.sku?.trim() || autoSku(input.slug, v)).toUpperCase() }));
  const skus = withSku.map((v) => v.sku);
  if (new Set(skus).size !== skus.length) throw new ApiError(400, "duplicate_sku", "มี SKU ซ้ำกันในตัวเลือกสินค้า");
  const clash = await variants.findOne({ _id: { $in: skus }, productId: { $ne: input.slug } });
  if (clash) throw new ApiError(409, "sku_taken", `SKU ${clash._id} ถูกใช้กับสินค้าอื่นแล้ว`);

  await products.updateOne(
    { _id: input.slug },
    {
      $set: {
        name: input.name,
        description: input.description,
        category: input.category,
        images: input.images,
        badge: input.badge,
        bestSeller: input.bestSeller,
        active: input.active,
        updatedAt: now,
      },
      ...(input.badge ? {} : { $unset: { badge: "" } }),
      $setOnInsert: { sort: Date.now(), createdAt: now },
    },
    { upsert: true },
  );

  const current = await variants.find({ productId: input.slug }).toArray();
  for (const [i, v] of withSku.entries()) {
    const prev = current.find((c) => c._id === v.sku);
    await variants.updateOne(
      { _id: v.sku },
      {
        $set: {
          productId: input.slug,
          color: v.color,
          pattern: v.pattern || undefined,
          size: v.size,
          price: v.price,
          compareAt: v.compareAt || undefined,
          lowStock: v.lowStock ?? settings.lowStockDefault,
          active: v.active,
          sort: i,
          updatedAt: now,
        },
        ...(v.pattern ? {} : { $unset: { pattern: "" } }),
        $setOnInsert: { stock: 0 },
      },
      { upsert: true },
    );
    if ((prev?.stock ?? 0) !== v.stock) {
      await setStock(v.sku, v.stock, { reason: prev ? "adjust" : "create", by: opts.by, note: "แก้ไขในหน้าสินค้า" });
    }
  }
  const removed = current.filter((c) => !skus.includes(c._id)).map((c) => c._id);
  if (removed.length) await variants.updateMany({ _id: { $in: removed } }, { $set: { active: false, updatedAt: now } });

  return getProductAdmin(input.slug);
}
