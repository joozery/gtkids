import { Hono } from "hono";
import { cols } from "../db";
import { parse, phoneSchema, z } from "../validate";
import { ApiError } from "../errors";
import { currentCustomer, endCustomerSession, publicCustomer, requireCustomer, type CustomerEnv } from "../services/customers";
import { startAffiliateSession } from "../services/affiliates";
import { getSettings } from "../services/settings";

/** บัญชีลูกค้า — /api/me/* (คุกกี้ gt_cust) */
export const meRoutes = new Hono<CustomerEnv>();

/** ล็อกอินอยู่ไหม — ไม่ล็อกอินคืน customer: null (ไม่ใช่ error) ให้หน้าร้านเรียกได้ทุกหน้า */
meRoutes.get("/", async (c) => {
  const cust = await currentCustomer(c);
  const settings = await getSettings();
  const { affiliates } = await cols();
  const isAffiliate = cust ? Boolean(await affiliates.findOne({ identityKeys: { $in: cust.identityKeys }, status: "active" }, { projection: { _id: 1 } })) : false;
  c.header("Cache-Control", "no-store");
  return c.json({
    customer: cust ? { ...publicCustomer(cust), isAffiliate } : null,
    // เปิดให้สมัครนายหน้าได้ไหม (ระบบนายหน้าเปิด + ร้านเปิดรับสมัคร)
    affiliateApply: settings.affiliate.enabled && settings.affiliate.applyOpen,
  });
});

meRoutes.post("/logout", async (c) => {
  await endCustomerSession(c);
  return c.json({ ok: true });
});

meRoutes.put("/profile", requireCustomer, async (c) => {
  const body = parse(
    z.object({
      name: z.string().trim().min(1).max(100),
      phone: phoneSchema,
      address: z.object({
        line1: z.string().trim().min(1).max(300),
        subdistrict: z.string().trim().max(100),
        district: z.string().trim().max(100),
        province: z.string().trim().max(100),
        postcode: z.string().trim().regex(/^\d{5}$|^$/, "รหัสไปรษณีย์ไม่ถูกต้อง"),
      }),
    }),
    await c.req.json(),
  );
  const { customers } = await cols();
  await customers.updateOne({ _id: c.get("customer")._id }, { $set: { profile: body } });
  return c.json({ ok: true });
});

meRoutes.get("/orders", requireCustomer, async (c) => {
  const { orders } = await cols();
  const list = await orders.find({ customerId: c.get("customer")._id }).sort({ createdAt: -1 }).limit(50).toArray();
  return c.json({
    orders: list.map((o) => ({
      orderNo: o._id,
      token: o.accessToken,
      createdAt: o.createdAt,
      status: o.status,
      method: o.payment.method,
      total: o.total,
      subtotal: o.subtotal,
      shippingFee: o.shippingFee,
      codFee: o.codFee ?? 0,
      items: o.items.reduce((n, i) => n + i.qty, 0),
      image: o.items[0]?.image ?? "",
      name: o.items[0]?.name ?? "",
      lines: o.items.map((i) => ({ name: i.name, color: i.color, pattern: i.pattern ?? "", size: i.size, qty: i.qty, price: i.price, image: i.image, slug: i.productSlug })),
      shipping: o.shipping ? { carrier: o.shipping.carrier, trackingNo: o.shipping.trackingNo } : null,
    })),
  });
});

/** สมัครเป็นนายหน้า (ส่งใบสมัครให้ร้านอนุมัติ) */
meRoutes.post("/affiliate-application", requireCustomer, async (c) => {
  const body = parse(
    z.object({
      name: z.string().trim().min(1, "กรอกชื่อที่ใช้").max(60),
      phone: phoneSchema,
      channel: z.string().trim().min(2, "บอกช่องทางที่จะขาย เช่น TikTok / Facebook / ไลฟ์").max(300),
      note: z.string().trim().max(500).default(""),
    }),
    await c.req.json(),
  );
  const settings = await getSettings();
  if (!settings.affiliate.enabled || !settings.affiliate.applyOpen) throw new ApiError(403, "closed", "ขณะนี้ยังไม่เปิดรับสมัครนายหน้า");
  const cust = c.get("customer");
  const cur = cust.affiliateApplication?.status;
  if (cur === "pending") throw new ApiError(409, "pending", "ส่งใบสมัครไปแล้ว รอร้านตรวจสอบ");
  if (cur === "approved") throw new ApiError(409, "approved", "คุณเป็นนายหน้าแล้ว");
  const { customers, affiliates } = await cols();
  // บัญชีนี้เป็นนายหน้าอยู่แล้ว (เช่น ร้านเชิญไว้) ไม่ต้องสมัคร
  if (await affiliates.findOne({ identityKeys: { $in: cust.identityKeys } }, { projection: { _id: 1 } })) {
    throw new ApiError(409, "approved", "บัญชีนี้เป็นนายหน้าอยู่แล้ว — เข้าสู่ระบบนายหน้าได้เลย");
  }
  await customers.updateOne({ _id: cust._id }, { $set: { affiliateApplication: { status: "pending", ...body, submittedAt: new Date() } } });
  return c.json({ ok: true }, 201);
});

/** เข้าหน้านายหน้าจากบัญชีลูกค้า (บัญชีลูกค้าพิสูจน์ตัวตนด้วย LINE/Google เดียวกันแล้ว) */
meRoutes.post("/affiliate/enter", requireCustomer, async (c) => {
  const cust = c.get("customer");
  const { affiliates } = await cols();
  const a = await affiliates.findOne({ identityKeys: { $in: cust.identityKeys }, status: "active" });
  if (!a) throw new ApiError(404, "not_affiliate", "บัญชีนี้ยังไม่ได้เป็นนายหน้า");
  await startAffiliateSession(c, a._id);
  return c.json({ ok: true });
});
