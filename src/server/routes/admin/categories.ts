import { Hono } from "hono";
import { cols } from "../../db";
import { ApiError, badRequest, notFound } from "../../errors";
import { parse, z } from "../../validate";
import type { AdminEnv } from "../../services/auth";
import { revalidateCatalog } from "../../revalidate";

export const categoryRoutes = new Hono<AdminEnv>();

const slugRe = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const body = z.object({
  name: z.string().trim().min(1, "กรุณากรอกชื่อหมวดหมู่").max(60),
  image: z.string().trim().max(500).default(""),
});
const createBody = body.extend({
  slug: z.string().trim().toLowerCase().max(40).regex(slugRe, "รหัสหมวด (slug) ใช้ได้เฉพาะ a-z 0-9 และ -").optional().or(z.literal("")),
});

function toRow(c: { _id: string; name: string; image: string; sort: number }, count: number) {
  return { slug: c._id, name: c.name, image: c.image, sort: c.sort, productCount: count };
}

categoryRoutes.get("/", async (c) => {
  const { categories, products } = await cols();
  const list = await categories.find().sort({ sort: 1 }).toArray();
  const counts = await products.aggregate<{ _id: string; n: number }>([{ $group: { _id: "$category", n: { $sum: 1 } } }]).toArray();
  const map = new Map(counts.map((x) => [x._id, x.n]));
  return c.json({ categories: list.map((x) => toRow(x, map.get(x._id) ?? 0)) });
});

categoryRoutes.post("/", async (c) => {
  const input = parse(createBody, await c.req.json());
  const { categories } = await cols();
  const slug = input.slug || `cat-${Math.random().toString(36).slice(2, 7)}`;
  if (await categories.findOne({ _id: slug })) throw new ApiError(409, "duplicate", "รหัสหมวดนี้ถูกใช้แล้ว");
  const last = await categories.find().sort({ sort: -1 }).limit(1).toArray();
  const doc = { _id: slug, name: input.name, image: input.image, sort: (last[0]?.sort ?? -1) + 1 };
  await categories.insertOne(doc);
  revalidateCatalog();
  return c.json({ category: toRow(doc, 0) }, 201);
});

// ต้องอยู่ก่อน /:slug
categoryRoutes.put("/order", async (c) => {
  const { slugs } = parse(z.object({ slugs: z.array(z.string()).min(1).max(200) }), await c.req.json());
  const { categories } = await cols();
  await categories.bulkWrite(slugs.map((s, i) => ({ updateOne: { filter: { _id: s }, update: { $set: { sort: i } } } })));
  revalidateCatalog();
  return c.json({ ok: true });
});

categoryRoutes.put("/:slug", async (c) => {
  const input = parse(body, await c.req.json());
  const { categories } = await cols();
  const r = await categories.findOneAndUpdate({ _id: c.req.param("slug") }, { $set: { name: input.name, image: input.image } }, { returnDocument: "after" });
  if (!r) throw notFound("หมวดหมู่");
  revalidateCatalog();
  return c.json({ ok: true });
});

categoryRoutes.delete("/:slug", async (c) => {
  const slug = c.req.param("slug");
  const { categories, products } = await cols();
  const n = await products.countDocuments({ category: slug });
  if (n > 0) throw badRequest(`ลบไม่ได้ — ยังมีสินค้า ${n} รายการในหมวดนี้ กรุณาย้ายสินค้าไปหมวดอื่นก่อน`);
  const r = await categories.deleteOne({ _id: slug });
  if (!r.deletedCount) throw notFound("หมวดหมู่");
  revalidateCatalog();
  return c.json({ ok: true });
});
