import { Hono } from "hono";
import { cols } from "../db";
import { ApiError, notFound } from "../errors";
import { parse, phoneSchema, z } from "../validate";
import { getSettings, shippingFeeFor, toPublicSettings } from "../services/settings";
import {
  createOrder,
  getOrderForCustomer,
  maybeExpireOrders,
  submitSlip,
  toCustomerOrder,
} from "../services/orders";
import { newKey, presignUpload } from "../services/storage";
import { promptpayQrSvg } from "../services/promptpay";
import { pushLine } from "../services/line";
import { currentCustomer } from "../services/customers";
import { resolveRef } from "../services/affiliates";

export const publicRoutes = new Hono();

const itemsSchema = z
  .array(z.object({ sku: z.string().min(1).max(64), qty: z.number().int().min(1).max(50) }))
  .min(1, "ไม่มีสินค้าในตะกร้า")
  .max(50);

/** สถานะร้าน + ค่าส่ง + ช่องทางชำระเงิน (ไม่ cache — ขึ้นกับเวลา) */
publicRoutes.get("/store", async (c) => {
  const s = toPublicSettings(await getSettings());
  c.header("Cache-Control", "no-store");
  return c.json(s);
});

/** สต็อกสดของสินค้า 1 ตัว */
publicRoutes.get("/products/:slug/stock", async (c) => {
  const { variants } = await cols();
  const vs = await variants
    .find({ productId: c.req.param("slug"), active: true }, { projection: { stock: 1 } })
    .toArray();
  c.header("Cache-Control", "no-store");
  return c.json({ stock: Object.fromEntries(vs.map((v) => [v._id, Math.max(0, v.stock)])) });
});

/** ตรวจราคา/สต็อกล่าสุดของตะกร้า และคำนวณยอด */
publicRoutes.post("/cart/quote", async (c) => {
  const { items } = parse(z.object({ items: itemsSchema }), await c.req.json());
  const { variants, products } = await cols();
  const [vs, settings] = await Promise.all([
    variants.find({ _id: { $in: items.map((i) => i.sku) } }).toArray(),
    getSettings(),
  ]);
  const ps = await products.find({ _id: { $in: vs.map((v) => v.productId) } }, { projection: { active: 1 } }).toArray();
  const lines = items.map((i) => {
    const v = vs.find((x) => x._id === i.sku);
    const available = Boolean(v?.active && ps.find((p) => p._id === v.productId)?.active);
    return { sku: i.sku, price: v?.price ?? 0, stock: available ? Math.max(0, v!.stock) : 0, available };
  });
  const subtotal = items.reduce((n, i) => {
    const l = lines.find((x) => x.sku === i.sku)!;
    return l.available ? n + l.price * i.qty : n;
  }, 0);
  const shippingFee = subtotal > 0 ? shippingFeeFor(subtotal, settings) : 0;
  return c.json({ lines, subtotal, shippingFee, total: subtotal + shippingFee, freeShippingMin: settings.freeShippingMin });
});

/** ตรวจรหัสนายหน้า (?ref=) — หน้าร้านเก็บไว้ในเครื่องลูกค้าตามจำนวนวันที่ร้านตั้ง */
publicRoutes.get("/ref/:code", async (c) => {
  const a = await resolveRef(c.req.param("code"));
  const settings = await getSettings();
  c.header("Cache-Control", "no-store");
  return c.json(a ? { valid: true, code: a.code, windowDays: settings.affiliate.windowDays } : { valid: false });
});

/** แปลงรายการ SKU จากลิงก์ตะกร้า (/b?i=SKU.qty~…) เป็นบรรทัดสินค้าสำหรับตะกร้า — ราคา/สต็อกจากฐานข้อมูล */
publicRoutes.post("/basket", async (c) => {
  const { items } = parse(z.object({ items: itemsSchema }), await c.req.json());
  const { variants, products } = await cols();
  const vs = await variants.find({ _id: { $in: items.map((i) => i.sku) }, active: true, stock: { $gt: 0 } }).toArray();
  const ps = await products.find({ _id: { $in: vs.map((v) => v.productId) }, active: true }).toArray();
  const lines = items.flatMap((i) => {
    const v = vs.find((x) => x._id === i.sku);
    const p = v && ps.find((x) => x._id === v.productId);
    if (!v || !p) return [];
    return [{ sku: v._id, slug: p._id, name: p.name, image: p.images[0] ?? "", color: v.color, pattern: v.pattern, size: v.size, price: v.price, qty: Math.min(i.qty, v.stock) }];
  });
  c.header("Cache-Control", "no-store");
  return c.json({ lines, missing: items.length - lines.length });
});

const orderSchema = z.object({
  items: itemsSchema,
  customer: z.object({
    name: z.string().trim().min(2, "กรุณากรอกชื่อ").max(100),
    phone: phoneSchema,
    contact: z.object({
      type: z.enum(["line", "facebook", "phone", "other"]),
      value: z.string().trim().max(100),
    }),
  }),
  address: z.object({
    line1: z.string().trim().min(5, "กรุณากรอกที่อยู่").max(300),
    subdistrict: z.string().trim().min(1, "กรุณากรอกตำบล/แขวง").max(100),
    district: z.string().trim().min(1, "กรุณากรอกอำเภอ/เขต").max(100),
    province: z.string().trim().min(1, "กรุณากรอกจังหวัด").max(100),
    postcode: z.string().trim().regex(/^\d{5}$/, "รหัสไปรษณีย์ไม่ถูกต้อง"),
  }),
  paymentMethod: z.enum(["promptpay", "bank", "cod"]),
  note: z.string().trim().max(500).optional(),
  ref: z.string().trim().max(20).optional(),
});

publicRoutes.post("/orders", async (c) => {
  const input = parse(orderSchema, await c.req.json());
  await maybeExpireOrders(); // คืนสต็อกจากออเดอร์ที่หมดเวลาก่อน จะได้ขายต่อได้
  const res = await createOrder({ ...input, customerId: (await currentCustomer(c))?._id });
  return c.json(res, 201);
});

/** ดูคำสั่งซื้อ (ต้องมี token ที่ได้ตอนสั่งซื้อ) + ข้อมูลการชำระเงิน */
publicRoutes.get("/orders/:no", async (c) => {
  const doc = await getOrderForCustomer(c.req.param("no"), c.req.query("t") ?? "");
  const settings = await getSettings();
  let payment: Record<string, unknown> | undefined;
  if (doc.status === "pending_payment" || doc.status === "payment_review") {
    if (doc.payment.method === "promptpay" && settings.payment.promptpay.id) {
      payment = {
        method: "promptpay",
        name: settings.payment.promptpay.name,
        qrSvg: await promptpayQrSvg(settings.payment.promptpay.id, doc.total),
      };
    } else {
      const { bankName, accountName, accountNo } = settings.payment.bank;
      payment = { method: "bank", bankName, accountName, accountNo };
    }
  }
  c.header("Cache-Control", "no-store");
  return c.json({ order: toCustomerOrder(doc), payment });
});

publicRoutes.post("/orders/:no/slip/upload-url", async (c) => {
  const no = c.req.param("no");
  const body = parse(
    z.object({ t: z.string(), contentType: z.string(), size: z.number() }),
    await c.req.json(),
  );
  const doc = await getOrderForCustomer(no, body.t);
  if (!["pending_payment", "payment_review"].includes(doc.status)) {
    throw new ApiError(409, "invalid_status", "คำสั่งซื้อนี้ไม่ต้องแนบสลิปแล้ว");
  }
  const key = newKey("slip", body.contentType, no);
  const { uploadUrl } = await presignUpload(key, body.contentType, body.size);
  return c.json({ uploadUrl, key });
});

publicRoutes.post("/orders/:no/slip", async (c) => {
  const no = c.req.param("no");
  const body = parse(z.object({ t: z.string(), key: z.string() }), await c.req.json());
  if (!body.key.startsWith(`slips/${no}/`)) throw new ApiError(400, "bad_key", "ไฟล์สลิปไม่ถูกต้อง");
  const doc = await submitSlip(no, body.t, body.key);
  return c.json({ order: toCustomerOrder(doc) });
});

/** ติดตามพัสดุด้วยเลขคำสั่งซื้อ + เบอร์โทร (ไม่ต้องมี token) */
publicRoutes.post("/track", async (c) => {
  const body = parse(
    z.object({ orderNo: z.string().trim().toUpperCase(), phone: phoneSchema }),
    await c.req.json(),
  );
  await maybeExpireOrders();
  const { orders } = await cols();
  const doc = await orders.findOne({ _id: body.orderNo, "customer.phone": body.phone });
  if (!doc) throw notFound("คำสั่งซื้อที่ตรงกับเบอร์โทรนี้");
  return c.json({
    orderNo: doc._id,
    status: doc.status,
    total: doc.total,
    itemCount: doc.items.reduce((n, i) => n + i.qty, 0),
    shipping: doc.shipping && { ...doc.shipping, shippedAt: doc.shipping.shippedAt.toISOString() },
    history: doc.history.map((h) => ({ status: h.status, at: h.at.toISOString(), note: h.note })),
    createdAt: doc.createdAt.toISOString(),
  });
});

/** ฟอร์มติดต่อร้าน → ส่งเข้า LINE ของร้าน (กันสแปมแบบเบา: honeypot + จำกัดความถี่ต่อ IP) */
const contactHits = new Map<string, number[]>();
publicRoutes.post("/contact", async (c) => {
  const body = parse(
    z.object({
      name: z.string().trim().min(1, "กรุณากรอกชื่อ").max(80),
      phone: phoneSchema,
      message: z.string().trim().min(2, "กรุณาพิมพ์ข้อความ").max(1000),
      website: z.string().max(200).optional(), // honeypot: คนจริงไม่เห็น/ไม่กรอก
    }),
    await c.req.json(),
  );
  if (body.website) return c.json({ ok: true }); // บอทเข้าใจว่าส่งสำเร็จ แต่ไม่ส่งจริง

  const ip = c.req.header("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const hits = (contactHits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  if (hits.length >= 3) throw new ApiError(429, "too_many", "ส่งข้อความบ่อยเกินไป กรุณารอสักครู่ หรือทักทาง LINE");
  hits.push(now);
  contactHits.set(ip, hits);
  if (contactHits.size > 500) for (const [k, v] of contactHits) if (v.every((t) => now - t > 10 * 60_000)) contactHits.delete(k);

  const res = await pushLine(`📩 ข้อความจากหน้าติดต่อเรา\nชื่อ: ${body.name}\nเบอร์: ${body.phone}\n\n${body.message}`);
  if (!res.ok) throw new ApiError(503, "send_failed", "ส่งข้อความไม่สำเร็จ กรุณาทักร้านทาง LINE แทน");
  return c.json({ ok: true });
});
