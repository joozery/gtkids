import { Hono } from "hono";
import { randomUUID } from "node:crypto";
import { cols } from "../../db";
import { ApiError, notFound } from "../../errors";
import { parse, z } from "../../validate";
import { type AdminEnv, requireOwner } from "../../services/auth";
import {
  approvedUnpaidFilter,
  createInvite,
  randomCode,
  effectiveRate,
  emptyStats,
  publicAffiliate,
  reissueInvite,
  revokeAffiliateSessions,
  statsByAffiliate,
} from "../../services/affiliates";
import { commissionState, REF_CODE_RE } from "@/lib/affiliate";

export const affiliateAdminRoutes = new Hono<AdminEnv>();

const rateSchema = z.object({
  mode: z.enum(["percent", "fixed"]),
  percent: z.number().min(0, "ต้องไม่ติดลบ").max(50, "คอมสูงสุด 50%"),
  fixed: z.number().int("ต้องเป็นจำนวนเต็ม").min(0, "ต้องไม่ติดลบ").max(10_000, "สูงสุด 10,000 บาท"),
});
const codeSchema = z
  .string()
  .trim()
  .transform((v) => v.toUpperCase())
  .refine((v) => REF_CODE_RE.test(v), "รหัสใช้ A-Z และ 0-9 ความยาว 3–20 ตัว");

async function row(a: Parameters<typeof publicAffiliate>[0], stats: ReturnType<typeof emptyStats>) {
  return { ...publicAffiliate(a), effectiveRate: await effectiveRate(a), invited: a.status === "invited", createdAt: a.createdAt, stats };
}

/* ---------- ใบสมัครนายหน้า (ลูกค้าสมัครจากหน้า "บัญชีของฉัน") ---------- */

affiliateAdminRoutes.get("/applications", async (c) => {
  const { customers } = await cols();
  const list = await customers
    .find({ affiliateApplication: { $exists: true } })
    .sort({ "affiliateApplication.submittedAt": -1 })
    .limit(100)
    .toArray();
  return c.json({
    applications: list.map((u) => ({
      customerId: u._id,
      status: u.affiliateApplication!.status,
      name: u.affiliateApplication!.name,
      phone: u.affiliateApplication!.phone,
      channel: u.affiliateApplication!.channel,
      note: u.affiliateApplication!.note,
      submittedAt: u.affiliateApplication!.submittedAt,
      decidedAt: u.affiliateApplication!.decidedAt ?? null,
      decisionNote: u.affiliateApplication!.decisionNote ?? "",
      accountName: u.name,
      email: u.email ?? null,
      providers: u.identities.map((i) => i.provider),
    })),
  });
});

/** อนุมัติ: สร้างบัญชีนายหน้าที่ผูกกับ LINE/Google ของผู้สมัคร (ล็อกอินได้ทันที ไม่ต้องตั้งรหัสผ่าน) */
affiliateAdminRoutes.post("/applications/:customerId/approve", requireOwner, async (c) => {
  const body = parse(z.object({ code: codeSchema.optional(), rate: rateSchema.optional() }), await c.req.json().catch(() => ({})));
  const { customers, affiliates } = await cols();
  const u = await customers.findOne({ _id: c.req.param("customerId") });
  const app = u?.affiliateApplication;
  if (!u || !app) throw notFound("ใบสมัคร");
  if (app.status === "approved") throw new ApiError(409, "approved", "อนุมัติไปแล้ว");
  if (await affiliates.findOne({ identityKeys: { $in: u.identityKeys } }, { projection: { _id: 1 } })) {
    throw new ApiError(409, "identity_taken", "บัญชี LINE/Google นี้เป็นนายหน้าอยู่แล้ว");
  }
  if (body.code && (await affiliates.findOne({ code: body.code }, { projection: { _id: 1 } }))) {
    throw new ApiError(409, "code_taken", "รหัสนายหน้านี้มีคนใช้แล้ว");
  }
  const id = randomUUID();
  let created = false;
  for (let i = 0; i < 5 && !created; i++) {
    try {
      await affiliates.insertOne({
        _id: id,
        name: app.name,
        code: body.code ?? randomCode(),
        status: "active",
        ...(body.rate ? { rate: body.rate } : {}),
        note: `สมัครเอง · ${app.channel}`.slice(0, 300),
        identities: u.identities,
        identityKeys: u.identityKeys,
        createdAt: new Date(),
        acceptedAt: new Date(),
      });
      created = true;
    } catch {
      if (body.code) throw new ApiError(409, "code_taken", "รหัสนายหน้านี้มีคนใช้แล้ว");
    }
  }
  if (!created) throw new ApiError(500, "code_failed", "สร้างรหัสนายหน้าไม่สำเร็จ ลองใหม่อีกครั้ง");
  await customers.updateOne(
    { _id: u._id },
    { $set: { "affiliateApplication.status": "approved", "affiliateApplication.decidedAt": new Date(), "affiliateApplication.affiliateId": id }, $unset: { "affiliateApplication.decisionNote": "" } },
  );
  return c.json({ affiliateId: id });
});

affiliateAdminRoutes.post("/applications/:customerId/reject", requireOwner, async (c) => {
  const { note } = parse(z.object({ note: z.string().trim().max(300).default("") }), await c.req.json().catch(() => ({})));
  const { customers } = await cols();
  const res = await customers.updateOne(
    { _id: c.req.param("customerId"), "affiliateApplication.status": "pending" },
    { $set: { "affiliateApplication.status": "rejected", "affiliateApplication.decidedAt": new Date(), "affiliateApplication.decisionNote": note } },
  );
  if (!res.matchedCount) throw notFound("ใบสมัครที่รอตรวจสอบ");
  return c.json({ ok: true });
});

affiliateAdminRoutes.get("/", async (c) => {
  const { affiliates } = await cols();
  const [list, stats] = await Promise.all([affiliates.find().sort({ createdAt: -1 }).toArray(), statsByAffiliate()]);
  return c.json({ affiliates: await Promise.all(list.map((a) => row(a, stats.get(a._id) ?? emptyStats()))) });
});

/** เชิญนายหน้า — ได้ token ครั้งเดียว (ฝั่งหน้าเว็บประกอบเป็นลิงก์) */
affiliateAdminRoutes.post("/", requireOwner, async (c) => {
  const body = parse(
    z.object({ name: z.string().trim().min(1, "กรอกชื่อนายหน้า").max(60), code: codeSchema.optional(), rate: rateSchema.optional(), note: z.string().trim().max(300).optional() }),
    await c.req.json(),
  );
  const { doc, token } = await createInvite(body);
  return c.json({ affiliate: await row(doc, emptyStats()), inviteToken: token }, 201);
});

affiliateAdminRoutes.get("/:id", async (c) => {
  const { affiliates, orders, affiliatePayouts } = await cols();
  const a = await affiliates.findOne({ _id: c.req.param("id") });
  if (!a) throw notFound("นายหน้า");
  const [recent, payouts, stats] = await Promise.all([
    orders.find({ "affiliate.id": a._id }).sort({ createdAt: -1 }).limit(100).toArray(),
    affiliatePayouts.find({ affiliateId: a._id }).sort({ at: -1 }).limit(50).toArray(),
    statsByAffiliate(a._id),
  ]);
  return c.json({
    affiliate: await row(a, stats.get(a._id) ?? emptyStats()),
    note: a.note ?? "",
    orders: recent.map((o) => ({
      orderNo: o._id,
      createdAt: o.createdAt,
      status: o.status,
      method: o.payment.method,
      subtotal: o.subtotal,
      commission: o.affiliate?.commission ?? 0,
      rate: o.affiliate ? { mode: o.affiliate.mode, percent: o.affiliate.percent, fixed: o.affiliate.fixed } : null,
      state: commissionState({ status: o.status, method: o.payment.method, paidAt: o.affiliate?.paidAt }),
    })),
    payouts: payouts.map((p) => ({ id: p._id, amount: p.amount, orders: p.orders.length, note: p.note ?? "", by: p.by, at: p.at })),
  });
});

affiliateAdminRoutes.patch("/:id", requireOwner, async (c) => {
  const body = parse(
    z.object({
      name: z.string().trim().min(1).max(60).optional(),
      code: codeSchema.optional(),
      rate: rateSchema.nullable().optional(), // null = ใช้ค่าเริ่มต้นของร้าน
      status: z.enum(["active", "suspended"]).optional(),
      note: z.string().trim().max(300).optional(),
    }),
    await c.req.json(),
  );
  const { affiliates } = await cols();
  const id = c.req.param("id");
  const cur = await affiliates.findOne({ _id: id });
  if (!cur) throw notFound("นายหน้า");
  if (body.code && body.code !== cur.code && (await affiliates.findOne({ code: body.code }, { projection: { _id: 1 } }))) {
    throw new ApiError(409, "code_taken", "รหัสนายหน้านี้มีคนใช้แล้ว");
  }
  if (body.status === "active" && cur.status === "invited") throw new ApiError(400, "not_accepted", "นายหน้ายังไม่ได้รับคำเชิญ");
  const $set: Record<string, unknown> = {};
  const $unset: Record<string, ""> = {};
  if (body.name !== undefined) $set.name = body.name;
  if (body.code !== undefined) $set.code = body.code;
  if (body.status !== undefined && cur.status !== "invited") $set.status = body.status;
  if (body.note !== undefined) $set.note = body.note;
  if (body.rate === null) $unset.rate = "";
  else if (body.rate) $set.rate = body.rate;
  try {
    await affiliates.updateOne({ _id: id }, { ...(Object.keys($set).length ? { $set } : {}), ...(Object.keys($unset).length ? { $unset } : {}) });
  } catch {
    throw new ApiError(409, "code_taken", "รหัสนายหน้านี้มีคนใช้แล้ว");
  }
  if (body.status === "suspended") await revokeAffiliateSessions(id);
  const [a, stats] = await Promise.all([affiliates.findOne({ _id: id }), statsByAffiliate(id)]);
  return c.json({ affiliate: await row(a!, stats.get(id) ?? emptyStats()) });
});

affiliateAdminRoutes.post("/:id/invite", requireOwner, async (c) => {
  const token = await reissueInvite(c.req.param("id"));
  return c.json({ inviteToken: token });
});

/** จ่ายค่าคอมที่ถึงเงื่อนไขแล้วทั้งหมด (ติ๊กว่าโอนให้แล้ว) */
affiliateAdminRoutes.post("/:id/payout", requireOwner, async (c) => {
  const { note } = parse(z.object({ note: z.string().trim().max(300).optional() }), await c.req.json().catch(() => ({})));
  const { orders, affiliatePayouts, affiliates } = await cols();
  const id = c.req.param("id");
  if (!(await affiliates.findOne({ _id: id }, { projection: { _id: 1 } }))) throw notFound("นายหน้า");
  const payoutId = randomUUID();
  const now = new Date();
  const res = await orders.updateMany(approvedUnpaidFilter(id), { $set: { "affiliate.paidAt": now, "affiliate.payoutId": payoutId } });
  if (!res.modifiedCount) throw new ApiError(400, "nothing_to_pay", "ไม่มีค่าคอมที่รอจ่าย");
  const paid = await orders.find({ "affiliate.payoutId": payoutId }, { projection: { affiliate: 1 } }).toArray();
  const amount = paid.reduce((n, o) => n + (o.affiliate?.commission ?? 0), 0);
  await affiliatePayouts.insertOne({ _id: payoutId, affiliateId: id, amount, orders: paid.map((o) => o._id), note, by: c.get("user").username, at: now });
  return c.json({ amount, orders: paid.length });
});

affiliateAdminRoutes.delete("/:id", requireOwner, async (c) => {
  const { affiliates, orders } = await cols();
  const id = c.req.param("id");
  if (await orders.findOne({ "affiliate.id": id }, { projection: { _id: 1 } })) {
    throw new ApiError(409, "has_orders", "นายหน้าคนนี้มีออเดอร์แล้ว ลบไม่ได้ — ใช้ “ระงับ” แทน");
  }
  const res = await affiliates.deleteOne({ _id: id });
  if (!res.deletedCount) throw notFound("นายหน้า");
  await revokeAffiliateSessions(id);
  return c.json({ ok: true });
});
