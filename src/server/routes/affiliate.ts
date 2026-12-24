import { Hono } from "hono";
import { cols } from "../db";
import { ApiError } from "../errors";
import { parse, z } from "../validate";
import { checkLoginRate, clearLoginFailures, recordLoginFailure } from "../services/auth";
import {
  type AffiliateEnv,
  acceptInvite,
  effectiveRate,
  emptyStats,
  endAffiliateSession,
  findByInvite,
  loginAffiliate,
  publicAffiliate,
  requireAffiliate,
  startAffiliateSession,
  statsByAffiliate,
} from "../services/affiliates";
import { getSettings } from "../services/settings";
import { commissionState } from "@/lib/affiliate";
import { mountLiveOwnerRoutes } from "./live-owner";

/** พอร์ทัลนายหน้า — /api/affiliate/* (คุกกี้ gt_aff แยกจากหลังบ้าน) */
export const affiliateRoutes = new Hono<AffiliateEnv>();

const passwordSchema = z.string().min(8, "รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร").max(128);
const usernameSchema = z.string().trim().min(3, "ชื่อผู้ใช้อย่างน้อย 3 ตัวอักษร").max(40).regex(/^[a-zA-Z0-9._-]+$/, "ชื่อผู้ใช้ใช้ได้เฉพาะ a-z 0-9 . _ -");

affiliateRoutes.get("/invite/:token", async (c) => {
  const a = await findByInvite(c.req.param("token"));
  if (!a) throw new ApiError(410, "invite_invalid", "ลิงก์เชิญหมดอายุหรือถูกใช้ไปแล้ว ติดต่อร้านเพื่อขอลิงก์ใหม่");
  return c.json({ name: a.name, hasAccount: Boolean(a.username) });
});

affiliateRoutes.post("/accept", async (c) => {
  const body = parse(
    z.object({ token: z.string().min(10).max(100), username: usernameSchema, password: passwordSchema, name: z.string().trim().min(1).max(60).optional() }),
    await c.req.json(),
  );
  const a = await acceptInvite(body.token, body);
  await startAffiliateSession(c, a._id);
  return c.json({ affiliate: publicAffiliate(a) }, 201);
});

affiliateRoutes.post("/login", async (c) => {
  const body = parse(z.object({ username: z.string().trim().toLowerCase(), password: z.string() }), await c.req.json());
  const key = `aff|${c.req.header("x-forwarded-for") ?? "local"}|${body.username}`;
  checkLoginRate(key);
  try {
    const a = await loginAffiliate(body.username, body.password);
    clearLoginFailures(key);
    await startAffiliateSession(c, a._id);
    return c.json({ affiliate: publicAffiliate(a) });
  } catch (e) {
    recordLoginFailure(key);
    throw e;
  }
});

affiliateRoutes.post("/logout", async (c) => {
  await endAffiliateSession(c);
  return c.json({ ok: true });
});

affiliateRoutes.get("/me", requireAffiliate, async (c) => {
  const a = c.get("affiliate");
  const settings = await getSettings();
  const stats = (await statsByAffiliate(a._id)).get(a._id) ?? emptyStats();
  return c.json({
    affiliate: publicAffiliate(a),
    enabled: settings.affiliate.enabled,
    windowDays: settings.affiliate.windowDays,
    effectiveRate: await effectiveRate(a),
    stats,
  });
});

affiliateRoutes.patch("/me/payout", requireAffiliate, async (c) => {
  const body = parse(
    z.object({
      method: z.enum(["promptpay", "bank"]),
      bankName: z.string().trim().max(60),
      accountName: z.string().trim().max(100),
      accountNo: z.string().trim().min(1, "กรอกเลขบัญชีหรือเบอร์พร้อมเพย์").max(30).regex(/^[\d-]+$/, "ใส่ได้เฉพาะตัวเลข"),
    }),
    await c.req.json(),
  );
  const { affiliates } = await cols();
  await affiliates.updateOne({ _id: c.get("affiliate")._id }, { $set: { payout: body } });
  return c.json({ ok: true });
});

/** ออเดอร์ของตัวเอง — ไม่ส่งข้อมูลลูกค้า (ชื่อ/เบอร์/ที่อยู่) ให้นายหน้า */
affiliateRoutes.get("/orders", requireAffiliate, async (c) => {
  const { orders, affiliatePayouts } = await cols();
  const id = c.get("affiliate")._id;
  const [list, payouts] = await Promise.all([
    orders.find({ "affiliate.id": id }).sort({ createdAt: -1 }).limit(200).toArray(),
    affiliatePayouts.find({ affiliateId: id }).sort({ at: -1 }).limit(50).toArray(),
  ]);
  return c.json({
    orders: list.map((o) => ({
      orderNo: o._id,
      createdAt: o.createdAt,
      subtotal: o.subtotal,
      items: o.items.reduce((n, i) => n + i.qty, 0),
      commission: o.affiliate?.commission ?? 0,
      state: commissionState({ status: o.status, method: o.payment.method, paidAt: o.affiliate?.paidAt }),
    })),
    payouts: payouts.map((p) => ({ id: p._id, amount: p.amount, orders: p.orders.length, at: p.at })),
  });
});

/** สินค้าสำหรับสร้างลิงก์ตะกร้า (เฉพาะที่ขายอยู่และมีสต็อก) */
affiliateRoutes.get("/products", requireAffiliate, async (c) => {
  const { products, variants } = await cols();
  const [ps, vs] = await Promise.all([
    products.find({ active: true }).sort({ sort: 1 }).toArray(),
    variants.find({ active: true, stock: { $gt: 0 } }).sort({ sort: 1 }).toArray(),
  ]);
  return c.json({
    products: ps
      .map((p) => ({
        slug: p._id,
        name: p.name,
        image: p.images[0] ?? "",
        variants: vs
          .filter((v) => v.productId === p._id)
          .map((v) => ({ sku: v._id, color: v.color, pattern: v.pattern, size: v.size, price: v.price })),
      }))
      .filter((p) => p.variants.length),
  });
});

/** ไลฟ์ขายของของนายหน้า — /api/affiliate/lives/* (ปักตะกร้าได้ ค่าคอมผูกกับรหัสนายหน้าเอง) */
const affiliateLives = new Hono<AffiliateEnv>();
affiliateLives.use("*", requireAffiliate);
mountLiveOwnerRoutes(affiliateLives, (c) => {
  const a = c.get("affiliate");
  return { owner: { type: "affiliate", id: a._id, code: a.code, name: a.name }, hostName: a.name };
});
affiliateRoutes.route("/lives", affiliateLives);
