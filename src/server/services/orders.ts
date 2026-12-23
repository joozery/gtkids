import "server-only";
import { randomBytes } from "node:crypto";
import { cols } from "../db";
import { ApiError } from "../errors";
import type { OrderDoc } from "../types";
import type { ContactChannel, OrderItem, OrderStatus, PaymentMethod, ShippingAddress } from "@/lib/types";
import { orderStatusLabel } from "@/lib/types";
import { formatPrice } from "@/lib/format";
import { codFeeFor } from "@/lib/cod";
import { getSettings, shippingFeeFor, storeStatus } from "./settings";
import { releaseStock, reserveStock } from "./stock";
import { notifyLine } from "./line";
import { checkSlip, isTransRefUsed, slip2goConfig } from "./slip2go";
import { bangkokParts } from "./time";
import { commissionFor } from "@/lib/affiliate";
import { effectiveRate, resolveRef } from "./affiliates";

export type CreateOrderInput = {
  items: { sku: string; qty: number }[];
  customer: { name: string; phone: string; contact: ContactChannel };
  address: ShippingAddress;
  paymentMethod: PaymentMethod;
  note?: string;
  /** รหัสนายหน้า (?ref=) ที่ลูกค้าเข้ามาผ่าน */
  ref?: string;
  /** ลูกค้าที่ล็อกอิน (ถ้ามี) */
  customerId?: string;
};

/** เลขคำสั่งซื้อ GT + YYMMDD + ลำดับของวัน (เวลาไทย) เช่น GT261218001 */
async function nextOrderNo() {
  const { counters } = await cols();
  const { yy, mm, dd } = bangkokParts();
  const day = `${yy}${mm}${dd}`;
  const c = await counters.findOneAndUpdate(
    { _id: `order-${day}` },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after" },
  );
  return `GT${day}${String(c!.seq).padStart(3, "0")}`;
}

export async function createOrder(input: CreateOrderInput) {
  const settings = await getSettings(true);
  const status = storeStatus(settings);
  if (!status.open) throw new ApiError(423, "store_closed", status.message);

  const method = settings.payment[input.paymentMethod];
  if (!method?.enabled) throw new ApiError(400, "payment_unavailable", "ช่องทางชำระเงินนี้ยังไม่เปิดใช้งาน");

  const { variants, products, orders } = await cols();
  const skus = [...new Set(input.items.map((i) => i.sku))];
  const vs = await variants.find({ _id: { $in: skus }, active: true }).toArray();
  const ps = await products
    .find({ _id: { $in: [...new Set(vs.map((v) => v.productId))] }, active: true })
    .toArray();
  const pmap = new Map(ps.map((p) => [p._id, p]));

  const items: OrderItem[] = input.items.map((i) => {
    const v = vs.find((x) => x._id === i.sku);
    const p = v && pmap.get(v.productId);
    if (!v || !p) throw new ApiError(409, "item_unavailable", `สินค้า ${i.sku} ไม่พร้อมขายแล้ว`, { sku: i.sku });
    return {
      sku: v._id,
      productSlug: p._id,
      name: p.name,
      color: v.color,
      pattern: v.pattern,
      size: v.size,
      price: v.price, // ราคาจากฐานข้อมูลเสมอ ไม่เชื่อราคาจากหน้าเว็บ
      qty: i.qty,
      image: p.images[0] ?? "",
    };
  });

  const subtotal = items.reduce((n, i) => n + i.price * i.qty, 0);
  const shippingFee = shippingFeeFor(subtotal, settings);
  const isCod = input.paymentMethod === "cod";
  const codFee = isCod ? codFeeFor(subtotal + shippingFee, settings.payment.cod) : 0;
  const aff = await resolveRef(input.ref);
  const affRate = aff ? await effectiveRate(aff) : null;
  const orderNo = await nextOrderNo();

  await reserveStock(items, { reason: "order", ref: orderNo });

  const now = new Date();
  const order: OrderDoc = {
    _id: orderNo,
    accessToken: randomBytes(18).toString("base64url"),
    items,
    subtotal,
    shippingFee,
    ...(isCod ? { codFee } : {}),
    total: subtotal + shippingFee + codFee,
    customer: input.customer,
    address: input.address,
    note: input.note,
    payment: { method: input.paymentMethod },
    ...(input.customerId ? { customerId: input.customerId } : {}),
    ...(aff && affRate
      ? { affiliate: { id: aff._id, code: aff.code, name: aff.name, ...affRate, commission: commissionFor(subtotal, affRate) } }
      : {}),
    // เก็บเงินปลายทาง: ไม่ต้องรอชำระ/แนบสลิป — ยืนยันออเดอร์ทันที ร้านแพ็คส่งได้เลย
    status: isCod ? "paid" : "pending_payment",
    ...(isCod ? {} : { expiresAt: new Date(now.getTime() + settings.paymentTimeoutMin * 60_000) }),
    history: [
      isCod
        ? { status: "paid" as const, at: now, note: `เก็บเงินปลายทาง (ค่าธรรมเนียม ${formatPrice(codFee)})` }
        : { status: "pending_payment" as const, at: now },
    ],
    createdAt: now,
    updatedAt: now,
  };
  try {
    await orders.insertOne(order);
  } catch (e) {
    await releaseStock(items, { reason: "cancel", ref: orderNo, note: "insert failed" });
    throw e;
  }

  // จำชื่อ/ที่อยู่ล่าสุดไว้เติมให้อัตโนมัติครั้งหน้า
  if (input.customerId) {
    const { customers } = await cols();
    await customers
      .updateOne({ _id: input.customerId }, { $set: { profile: { name: input.customer.name, phone: input.customer.phone, address: input.address } } })
      .catch(() => {});
  }

  notifyLine(
    [
      `🛒 คำสั่งซื้อใหม่ ${orderNo}`,
      `ลูกค้า: ${order.customer.name} (${order.customer.phone})`,
      ...items.map((i) => `• ${i.name} ${i.color}${i.pattern ? `/${i.pattern}` : ""} ไซส์ ${i.size} x${i.qty}`),
      isCod
        ? `ยอดเก็บปลายทาง ${formatPrice(order.total)} (รวมค่าธรรมเนียม COD ${formatPrice(codFee)})`
        : `ยอดสุทธิ ${formatPrice(order.total)} (${input.paymentMethod === "promptpay" ? "พร้อมเพย์" : "โอนธนาคาร"})`,
      isCod ? `สถานะ: 📦 เก็บเงินปลายทาง — พร้อมแพ็คส่ง` : `สถานะ: รอชำระเงิน`,
    ].join("\n"),
  );

  return { orderNo, accessToken: order.accessToken };
}

/** เปลี่ยนสถานะแบบมีเงื่อนไข (ต้องอยู่ในสถานะ from) กันการกดซ้ำ/ชนกัน */
export async function transition(
  orderNo: string,
  from: OrderStatus[],
  to: OrderStatus,
  opts: { by?: string; note?: string; set?: Record<string, unknown>; unset?: Record<string, ""> } = {},
) {
  const { orders } = await cols();
  const now = new Date();
  const doc = await orders.findOneAndUpdate(
    { _id: orderNo, status: { $in: from } },
    {
      $set: { status: to, updatedAt: now, ...opts.set },
      ...(opts.unset ? { $unset: opts.unset } : {}),
      $push: { history: { status: to, at: now, by: opts.by, note: opts.note } },
    },
    { returnDocument: "after" },
  );
  if (!doc) {
    const cur = await orders.findOne({ _id: orderNo }, { projection: { status: 1 } });
    if (!cur) throw new ApiError(404, "order_not_found", "ไม่พบคำสั่งซื้อ");
    throw new ApiError(409, "invalid_status", `ทำรายการไม่ได้ เพราะคำสั่งซื้ออยู่ในสถานะ “${orderStatusLabel[cur.status]}”`);
  }
  return doc;
}

/** ยกเลิกออเดอร์ที่เลยเวลาชำระเงิน แล้วคืนสต็อก */
export async function expireOverdueOrders() {
  const { orders } = await cols();
  const overdue = await orders
    .find({ status: "pending_payment", expiresAt: { $lt: new Date() } }, { projection: { _id: 1 } })
    .limit(200)
    .toArray();
  let count = 0;
  for (const { _id } of overdue) {
    try {
      const doc = await transition(_id, ["pending_payment"], "expired", { note: "ไม่ชำระเงินภายในเวลาที่กำหนด", unset: { expiresAt: "" } });
      await releaseStock(doc.items, { reason: "expire", ref: _id });
      count++;
    } catch {
      // มีคนเปลี่ยนสถานะไปก่อนแล้ว (เช่น ลูกค้าแนบสลิปพอดี) — ข้าม
    }
  }
  if (count) notifyLine(`⏰ ยกเลิกคำสั่งซื้อที่ไม่ชำระเงินภายในเวลา ${count} รายการ (คืนสต็อกแล้ว)`);
  return count;
}

let lastSweep = 0;
/** เรียกได้บ่อย — ทำงานจริงอย่างมาก 1 ครั้งต่อ 30 วินาที */
export async function maybeExpireOrders() {
  if (Date.now() - lastSweep < 30_000) return;
  lastSweep = Date.now();
  await expireOverdueOrders().catch((e) => console.error("[orders] expire sweep failed", e));
}

export async function getOrderForCustomer(orderNo: string, token: string) {
  await maybeExpireOrders();
  const { orders } = await cols();
  const doc = await orders.findOne({ _id: orderNo });
  if (!doc || doc.accessToken !== token) throw new ApiError(404, "order_not_found", "ไม่พบคำสั่งซื้อ");
  return doc;
}

export async function submitSlip(orderNo: string, token: string, slipKey: string) {
  const doc = await getOrderForCustomer(orderNo, token);
  if (doc.status === "pending_payment" && doc.expiresAt && doc.expiresAt < new Date()) {
    await expireOverdueOrders();
    throw new ApiError(409, "order_expired", "คำสั่งซื้อหมดเวลาชำระเงินแล้ว");
  }
  const updated = await transition(orderNo, ["pending_payment", "payment_review"], "payment_review", {
    note: doc.status === "payment_review" ? "แนบสลิปใหม่" : "แนบสลิปแล้ว",
    set: { "payment.slipKey": slipKey, "payment.slipUploadedAt": new Date() },
    unset: { expiresAt: "", "payment.slipCheck": "" },
  });
  const checked = await verifySlipForOrder(updated, "Slip2Go");
  if (checked.status !== "paid") {
    const sc = checked.payment.slipCheck;
    const flag = sc ? (sc.status === "invalid" ? `\n⚠️ ตรวจสลิปไม่ผ่าน: ${sc.message}` : sc.status === "error" ? `\n(ตรวจสลิปอัตโนมัติไม่ได้: ${sc.message})` : "") : "";
    notifyLine(`💳 ลูกค้าแนบสลิปแล้ว ${orderNo}\nยอด ${formatPrice(updated.total)}${flag}\nกรุณาตรวจสอบในหลังบ้าน`);
  }
  return checked;
}

/**
 * ตรวจสลิปด้วย Slip2Go แล้วบันทึกผลไว้ที่ออเดอร์ — ถ้าผ่านและเปิด “ยืนยันอัตโนมัติ” จะเปลี่ยนเป็นชำระแล้วทันที
 * ไม่ผ่าน/ตรวจไม่ได้ → ออเดอร์ยังอยู่ที่ “รอตรวจสลิป” ให้แอดมินตัดสินใจ (ไม่ปฏิเสธเองเด็ดขาด)
 */
export async function verifySlipForOrder(doc: OrderDoc, by: string): Promise<OrderDoc> {
  const cfg = await slip2goConfig();
  if (!cfg.ready || !doc.payment.slipKey) return doc;
  const result = await checkSlip(doc);
  if (result.status === "valid" && result.transRef && (await isTransRefUsed(result.transRef, doc._id))) {
    result.status = "invalid";
    result.message = "สลิปนี้เคยใช้กับออเดอร์อื่นแล้ว (สลิปซ้ำ)";
  }
  const { orders } = await cols();
  const slipKey = doc.payment.slipKey;
  // ผูกกับ slipKey เดิม — ถ้าลูกค้าแนบใบใหม่ระหว่างรอผลตรวจ ผลเก่าจะไม่ทับ
  const saved = await orders.findOneAndUpdate(
    { _id: doc._id, "payment.slipKey": slipKey },
    { $set: { "payment.slipCheck": result, updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!saved) return doc;
  if (result.status === "valid" && cfg.autoConfirm && saved.status === "payment_review") {
    try {
      const paid = await transition(doc._id, ["payment_review"], "paid", {
        by,
        note: `ยืนยันการชำระเงินอัตโนมัติ (ตรวจสลิปผ่าน อ้างอิง ${result.transRef ?? "-"})`,
        set: { "payment.confirmedAt": new Date(), "payment.confirmedBy": by },
      });
      notifyLine(`✅ ตรวจสลิปผ่าน ยืนยันชำระเงินอัตโนมัติ ${doc._id}\nยอด ${formatPrice(paid.total)}`);
      return paid;
    } catch {
      return saved; // แอดมินกดยืนยัน/ยกเลิกไปก่อนแล้ว
    }
  }
  return saved;
}

export async function cancelOrder(orderNo: string, by: string, note?: string) {
  const doc = await transition(orderNo, ["pending_payment", "payment_review", "paid", "packing"], "cancelled", {
    by,
    note,
    unset: { expiresAt: "" },
  });
  await releaseStock(doc.items, { reason: "cancel", ref: orderNo, by });
  return doc;
}

export async function rejectSlip(orderNo: string, by: string, note?: string) {
  const settings = await getSettings();
  return transition(orderNo, ["payment_review"], "pending_payment", {
    by,
    note: note || "สลิปไม่ถูกต้อง กรุณาแนบใหม่",
    set: { expiresAt: new Date(Date.now() + settings.paymentTimeoutMin * 60_000) },
    unset: { "payment.slipKey": "", "payment.slipUploadedAt": "", "payment.slipCheck": "" },
  });
}

/** ข้อมูลที่ลูกค้าเห็นได้ (ไม่มี token / สลิป) */
export function toCustomerOrder(doc: OrderDoc) {
  return {
    orderNo: doc._id,
    status: doc.status,
    items: doc.items,
    subtotal: doc.subtotal,
    shippingFee: doc.shippingFee,
    codFee: doc.codFee ?? 0,
    total: doc.total,
    customer: doc.customer,
    address: doc.address,
    note: doc.note,
    paymentMethod: doc.payment.method,
    slipUploaded: Boolean(doc.payment.slipKey),
    expiresAt: doc.expiresAt?.toISOString(),
    shipping: doc.shipping && { ...doc.shipping, shippedAt: doc.shipping.shippedAt.toISOString() },
    history: doc.history.map((h) => ({ status: h.status, at: h.at.toISOString(), note: h.note })),
    createdAt: doc.createdAt.toISOString(),
  };
}

export type CustomerOrder = ReturnType<typeof toCustomerOrder>;
