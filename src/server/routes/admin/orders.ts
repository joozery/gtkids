import { Hono } from "hono";
import type { Filter } from "mongodb";
import { cols } from "../../db";
import { ApiError, notFound } from "../../errors";
import { parse, z } from "../../validate";
import type { AdminEnv } from "../../services/auth";
import type { OrderDoc } from "../../types";
import { cancelOrder, maybeExpireOrders, rejectSlip, transition, verifySlipForOrder } from "../../services/orders";
import { privateUrl } from "../../services/storage";
import { getSettings } from "../../services/settings";
import { qrSvg } from "../../services/promptpay";
import { notifyLine } from "../../services/line";
import { orderStatusLabel, type OrderStatus } from "@/lib/types";

export const orderRoutes = new Hono<AdminEnv>();

const STATUSES = Object.keys(orderStatusLabel) as OrderStatus[];

function toAdminOrder(o: OrderDoc) {
  const { accessToken, ...rest } = o;
  void accessToken;
  return {
    ...rest,
    orderNo: o._id,
    expiresAt: o.expiresAt?.toISOString(),
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
    shipping: o.shipping && { ...o.shipping, shippedAt: o.shipping.shippedAt.toISOString() },
    history: o.history.map((h) => ({ ...h, at: h.at.toISOString() })),
    payment: {
      ...o.payment,
      slipUploadedAt: o.payment.slipUploadedAt?.toISOString(),
      confirmedAt: o.payment.confirmedAt?.toISOString(),
    },
  };
}

orderRoutes.get("/", async (c) => {
  await maybeExpireOrders();
  const status = c.req.query("status");
  const q = c.req.query("q")?.trim();
  const page = Math.max(1, Number(c.req.query("page")) || 1);
  const limit = 30;
  const filter: Filter<OrderDoc> = {};
  if (status && STATUSES.includes(status as OrderStatus)) filter.status = status as OrderStatus;
  if (q) {
    const esc = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { _id: { $regex: esc, $options: "i" } },
      { "customer.name": { $regex: esc, $options: "i" } },
      { "customer.phone": { $regex: esc.replace(/\D/g, "") || esc } },
      { "shipping.trackingNo": { $regex: esc, $options: "i" } },
    ];
  }
  const { orders } = await cols();
  const [list, total] = await Promise.all([
    orders
      .find(filter, { projection: { accessToken: 0, history: 0, address: 0 } })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    orders.countDocuments(filter),
  ]);
  return c.json({
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
    total,
    orders: list.map((o) => ({
      orderNo: o._id,
      customer: o.customer.name,
      phone: o.customer.phone,
      contact: o.customer.contact,
      itemCount: o.items.reduce((n, i) => n + i.qty, 0),
      items: o.items.slice(0, 3).map((i) => ({ name: i.name, image: i.image, size: i.size, color: i.color, qty: i.qty })),
      total: o.total,
      status: o.status,
      paymentMethod: o.payment.method,
      hasSlip: Boolean(o.payment.slipKey),
      expiresAt: o.status === "pending_payment" ? o.expiresAt?.toISOString() : undefined,
      carrier: o.shipping?.carrier,
      trackingNo: o.shipping?.trackingNo,
      createdAt: o.createdAt.toISOString(),
    })),
  });
});

orderRoutes.get("/:no", async (c) => {
  const { orders } = await cols();
  const o = await orders.findOne({ _id: c.req.param("no") });
  if (!o) throw notFound("คำสั่งซื้อ");
  return c.json({
    order: toAdminOrder(o),
    slipUrl: o.payment.slipKey ? await privateUrl(o.payment.slipKey) : undefined,
  });
});

/** ข้อมูลสำหรับพิมพ์ใบปะหน้า/ใบสั่งซื้อ */
orderRoutes.get("/:no/print", async (c) => {
  const { orders } = await cols();
  const o = await orders.findOne({ _id: c.req.param("no") });
  if (!o) throw notFound("คำสั่งซื้อ");
  const settings = await getSettings();
  return c.json({ order: toAdminOrder(o), sender: settings.sender, qrSvg: await qrSvg(o._id) });
});

const by = (c: { get: (k: "user") => { name: string } }) => c.get("user").name;

orderRoutes.post("/:no/confirm-payment", async (c) => {
  const doc = await transition(c.req.param("no"), ["payment_review", "pending_payment"], "paid", {
    by: by(c),
    note: "ยืนยันการชำระเงิน",
    set: { "payment.confirmedAt": new Date(), "payment.confirmedBy": by(c) },
    unset: { expiresAt: "" },
  });
  return c.json({ order: toAdminOrder(doc) });
});

/** ตรวจสลิปด้วย Slip2Go อีกครั้ง (เช่น หลังเติมโควต้า หรือครั้งก่อนตรวจไม่ได้) */
orderRoutes.post("/:no/recheck-slip", async (c) => {
  const { orders } = await cols();
  const o = await orders.findOne({ _id: c.req.param("no") });
  if (!o) throw notFound("คำสั่งซื้อ");
  if (o.status !== "payment_review" || !o.payment.slipKey) throw new ApiError(409, "invalid_status", "ออเดอร์นี้ไม่ได้อยู่ในสถานะรอตรวจสลิป");
  const doc = await verifySlipForOrder(o, by(c));
  return c.json({ order: toAdminOrder(doc) });
});

orderRoutes.post("/:no/reject-slip", async (c) => {
  const { note } = parse(z.object({ note: z.string().max(300).optional() }), await c.req.json().catch(() => ({})));
  const doc = await rejectSlip(c.req.param("no"), by(c), note);
  return c.json({ order: toAdminOrder(doc) });
});

orderRoutes.post("/:no/packing", async (c) => {
  const doc = await transition(c.req.param("no"), ["paid"], "packing", { by: by(c) });
  return c.json({ order: toAdminOrder(doc) });
});

orderRoutes.post("/:no/ship", async (c) => {
  const body = parse(
    z.object({ carrier: z.string().trim().min(1, "กรุณาเลือกขนส่ง").max(60), trackingNo: z.string().trim().min(4, "กรุณากรอกเลขพัสดุ").max(60) }),
    await c.req.json(),
  );
  const no = c.req.param("no");
  const doc = await transition(no, ["paid", "packing", "shipped"], "shipped", {
    by: by(c),
    note: `${body.carrier} ${body.trackingNo}`,
    set: { shipping: { ...body, shippedAt: new Date() } },
  });
  notifyLine(`📦 จัดส่งแล้ว ${no}\n${body.carrier}: ${body.trackingNo}`);
  return c.json({ order: toAdminOrder(doc) });
});

orderRoutes.post("/:no/delivered", async (c) => {
  const doc = await transition(c.req.param("no"), ["shipped"], "delivered", { by: by(c) });
  return c.json({ order: toAdminOrder(doc) });
});

orderRoutes.post("/:no/cancel", async (c) => {
  const { note } = parse(z.object({ note: z.string().max(300).optional() }), await c.req.json().catch(() => ({})));
  const doc = await cancelOrder(c.req.param("no"), by(c), note);
  return c.json({ order: toAdminOrder(doc) });
});
