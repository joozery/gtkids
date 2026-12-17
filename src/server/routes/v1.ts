import { Hono } from "hono";
import { cols } from "../db";
import { ApiError, notFound } from "../errors";
import { parse, z } from "../validate";
import { hashApiKey } from "../services/auth";
import { getSettings } from "../services/settings";
import { adjustStock, setStock } from "../services/stock";

/**
 * Stock API สำหรับเชื่อมกับแพลตฟอร์ม/ระบบอื่น
 * ส่ง header:  x-api-key: <key จากหน้า ตั้งค่า → เชื่อมต่อระบบอื่น>
 */
export const v1Routes = new Hono();

v1Routes.use("*", async (c, next) => {
  const key = c.req.header("x-api-key");
  const s = await getSettings();
  if (!key || !s.apiKey || hashApiKey(key) !== s.apiKey.hash) throw new ApiError(401, "invalid_api_key", "API key ไม่ถูกต้อง");
  await next();
});

v1Routes.get("/stock", async (c) => {
  const { variants } = await cols();
  const vs = await variants.find({}, { projection: { stock: 1, active: 1, price: 1, productId: 1, color: 1, pattern: 1, size: 1, updatedAt: 1 } }).toArray();
  return c.json({
    items: vs.map((v) => ({ sku: v._id, productId: v.productId, color: v.color, pattern: v.pattern, size: v.size, price: v.price, stock: v.stock, active: v.active, updatedAt: v.updatedAt })),
  });
});

v1Routes.get("/stock/:sku", async (c) => {
  const { variants } = await cols();
  const v = await variants.findOne({ _id: c.req.param("sku") });
  if (!v) throw notFound("SKU");
  return c.json({ sku: v._id, stock: v.stock, active: v.active, price: v.price });
});

/** { "delta": -1 } ตัด/เพิ่มสต็อก หรือ { "set": 10 } ตั้งค่าตรงๆ */
v1Routes.post("/stock/:sku", async (c) => {
  const body = parse(
    z.union([
      z.object({ delta: z.number().int(), ref: z.string().max(100).optional() }),
      z.object({ set: z.number().int().min(0), ref: z.string().max(100).optional() }),
    ]),
    await c.req.json(),
  );
  const sku = c.req.param("sku");
  const ctx = { reason: "api" as const, ref: body.ref, by: "api" };
  const v = "delta" in body ? await adjustStock(sku, body.delta, ctx) : await setStock(sku, body.set, ctx);
  return c.json({ sku: v._id, stock: v.stock });
});
