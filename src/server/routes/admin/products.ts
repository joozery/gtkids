import { Hono } from "hono";
import { cols } from "../../db";
import { parse, z } from "../../validate";
import type { AdminEnv } from "../../services/auth";
import { getProductAdmin, listProductsAdmin, saveProduct, setProductActive } from "../../services/catalog";
import { newKey, presignUpload } from "../../services/storage";
import { revalidateCatalog } from "../../revalidate";

export const productRoutes = new Hono<AdminEnv>();

const variantSchema = z.object({
  sku: z.string().trim().max(40).regex(/^[A-Za-z0-9_-]*$/, "SKU ใช้ได้เฉพาะ A-Z 0-9 - _").optional(),
  color: z.string().trim().min(1, "กรุณากรอกสี").max(40),
  pattern: z.string().trim().max(40).optional(),
  size: z.string().trim().min(1, "กรุณากรอกไซส์").max(20),
  price: z.number().int().min(0).max(1_000_000),
  compareAt: z.number().int().min(0).max(1_000_000).optional(),
  stock: z.number().int().min(0).max(1_000_000),
  lowStock: z.number().int().min(0).max(10_000).optional(),
  active: z.boolean(),
});

const productSchema = z.object({
  slug: z.string().trim().min(2).max(60).regex(/^[a-z0-9-]+$/, "รหัสสินค้า (slug) ใช้ได้เฉพาะ a-z 0-9 และ -"),
  name: z.string().trim().min(1, "กรุณากรอกชื่อสินค้า").max(120),
  description: z.string().trim().max(3000),
  category: z.string().min(1, "กรุณาเลือกหมวดหมู่"),
  images: z.array(z.string().max(500)).max(10),
  badge: z.enum(["ขายดี", "แนะนำ", "ใหม่"]).optional(),
  bestSeller: z.boolean(),
  active: z.boolean(),
  variants: z.array(variantSchema).min(1, "ต้องมีตัวเลือกสินค้าอย่างน้อย 1 รายการ").max(200),
});

productRoutes.get("/", async (c) => c.json({ products: await listProductsAdmin() }));

productRoutes.get("/categories", async (c) => {
  const { categories } = await cols();
  const list = await categories.find().sort({ sort: 1 }).toArray();
  return c.json({ categories: list.map((x) => ({ slug: x._id, name: x.name })) });
});

productRoutes.get("/:slug", async (c) => c.json({ product: await getProductAdmin(c.req.param("slug")) }));

productRoutes.post("/", async (c) => {
  const input = parse(productSchema, await c.req.json());
  const product = await saveProduct(input, { isNew: true, by: c.get("user").name });
  revalidateCatalog();
  return c.json({ product }, 201);
});

productRoutes.put("/:slug", async (c) => {
  const input = parse(productSchema, { ...((await c.req.json()) as object), slug: c.req.param("slug") });
  const product = await saveProduct(input, { isNew: false, by: c.get("user").name });
  revalidateCatalog();
  return c.json({ product });
});

productRoutes.patch("/:slug/active", async (c) => {
  const { active } = parse(z.object({ active: z.boolean() }), await c.req.json());
  await setProductActive(c.req.param("slug"), active);
  revalidateCatalog();
  return c.json({ ok: true, active });
});

productRoutes.post("/upload-url", async (c) => {
  const body = parse(z.object({ contentType: z.string(), size: z.number() }), await c.req.json());
  const key = newKey("product", body.contentType);
  return c.json(await presignUpload(key, body.contentType, body.size));
});
