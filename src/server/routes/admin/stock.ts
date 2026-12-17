import { Hono } from "hono";
import type { Filter } from "mongodb";
import { cols } from "../../db";
import { notFound } from "../../errors";
import { parse, z } from "../../validate";
import type { AdminEnv } from "../../services/auth";
import type { VariantDoc } from "../../types";
import { adjustStock, setStock } from "../../services/stock";
import { qrSvg } from "../../services/promptpay";

export const stockRoutes = new Hono<AdminEnv>();

async function withNames(vs: VariantDoc[]) {
  const { products } = await cols();
  const ps = await products
    .find({ _id: { $in: [...new Set(vs.map((v) => v.productId))] } }, { projection: { name: 1, images: 1 } })
    .toArray();
  const map = new Map(ps.map((p) => [p._id, p]));
  return vs.map((v) => ({
    sku: v._id,
    productId: v.productId,
    name: map.get(v.productId)?.name ?? v.productId,
    image: map.get(v.productId)?.images[0] ?? "",
    color: v.color,
    pattern: v.pattern,
    size: v.size,
    price: v.price,
    stock: v.stock,
    lowStock: v.lowStock,
    active: v.active,
  }));
}

stockRoutes.get("/", async (c) => {
  const q = c.req.query("q")?.trim();
  const filter: Filter<VariantDoc> = { active: true };
  if (c.req.query("low") === "1") filter.$expr = { $lte: ["$stock", "$lowStock"] };
  if (q) {
    const esc = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const { products } = await cols();
    const ids = (await products.find({ name: { $regex: esc, $options: "i" } }, { projection: { _id: 1 } }).toArray()).map((p) => p._id);
    filter.$or = [{ _id: { $regex: esc, $options: "i" } }, { productId: { $in: ids } }, { color: { $regex: esc, $options: "i" } }];
  }
  const { variants } = await cols();
  const vs = await variants.find(filter).sort({ productId: 1, sort: 1 }).limit(500).toArray();
  return c.json({ items: await withNames(vs) });
});

/** สแกน QR/บาร์โค้ด: ถ้าเป็น SKU คืนข้อมูลสินค้า ถ้าเป็นเลขออเดอร์คืนเลขออเดอร์ */
stockRoutes.get("/lookup/:code", async (c) => {
  const code = decodeURIComponent(c.req.param("code")).trim().toUpperCase();
  const { variants, orders } = await cols();
  const v = await variants.findOne({ _id: code });
  if (v) return c.json({ type: "sku", item: (await withNames([v]))[0] });
  const o = await orders.findOne({ _id: code }, { projection: { _id: 1, status: 1 } });
  if (o) return c.json({ type: "order", orderNo: o._id, status: o.status });
  throw notFound(`รหัส ${code}`);
});

const reasonSchema = z.enum(["adjust", "scan"]).default("adjust");

stockRoutes.post("/:sku/adjust", async (c) => {
  const body = parse(
    z.object({ delta: z.number().int().refine((n) => n !== 0, "จำนวนต้องไม่เป็น 0"), note: z.string().max(200).optional(), reason: reasonSchema }),
    await c.req.json(),
  );
  const v = await adjustStock(c.req.param("sku"), body.delta, { reason: body.reason, note: body.note, by: c.get("user").name });
  return c.json({ item: (await withNames([v]))[0] });
});

stockRoutes.post("/:sku/set", async (c) => {
  const body = parse(z.object({ value: z.number().int().min(0), note: z.string().max(200).optional() }), await c.req.json());
  const v = await setStock(c.req.param("sku"), body.value, { reason: "adjust", note: body.note, by: c.get("user").name });
  return c.json({ item: (await withNames([v]))[0] });
});

stockRoutes.get("/:sku/movements", async (c) => {
  const { movements } = await cols();
  const list = await movements.find({ sku: c.req.param("sku") }).sort({ at: -1 }).limit(100).toArray();
  return c.json({ movements: list.map((m) => ({ ...m, _id: undefined, at: m.at.toISOString() })) });
});

/** ข้อมูลพิมพ์ป้าย QR ของ SKU */
stockRoutes.post("/labels", async (c) => {
  const { skus } = parse(z.object({ skus: z.array(z.string()).min(1).max(300) }), await c.req.json());
  const { variants } = await cols();
  const vs = await variants.find({ _id: { $in: skus } }).toArray();
  const items = await withNames(vs);
  const labels = await Promise.all(items.map(async (i) => ({ ...i, qrSvg: await qrSvg(i.sku) })));
  return c.json({ labels: skus.flatMap((s) => labels.find((l) => l.sku === s) ?? []) });
});
