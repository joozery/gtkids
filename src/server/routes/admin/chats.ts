import { Hono } from "hono";
import type { Filter } from "mongodb";
import type { ChatConversationDoc } from "../../types";
import { cols } from "../../db";
import { notFound } from "../../errors";
import { parse, phoneSchema, z } from "../../validate";
import { CHAT_LABEL_KEYS } from "@/lib/chat-labels";
import { saveEvent } from "../../services/chat-core";
import type { AdminEnv } from "../../services/auth";
import { fetchLineContent, lineStatus } from "../../services/line";
import { metaStatus } from "../../services/meta";
import { sendText, toConversation, toMessage } from "../../services/chat";

export const chatRoutes = new Hono<AdminEnv>();

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** รายการห้องแชท (ล่าสุดก่อน) */
chatRoutes.get("/", async (c) => {
  const q = c.req.query("q")?.trim();
  const unreadOnly = c.req.query("unread") === "1";
  const channel = c.req.query("channel");
  const status = c.req.query("status");
  const label = c.req.query("label");
  const { conversations } = await cols();
  const filter: Filter<ChatConversationDoc> = {
    ...(q ? { name: { $regex: escapeRegex(q), $options: "i" } } : {}),
    ...(unreadOnly ? { unread: { $gt: 0 } } : {}),
    ...(channel === "line" || channel === "messenger" || channel === "instagram" ? { channel } : {}),
    // ห้องเก่าที่ยังไม่มี status นับเป็น open
    ...(status === "done" ? { status: "done" } : status === "open" ? { status: { $ne: "done" } } : {}),
    ...(label ? { labels: label } : {}),
  };
  const [list, unreadCount, openCount, line, meta] = await Promise.all([
    conversations.find(filter).sort({ "lastMessage.at": -1 }).limit(200).toArray(),
    conversations.countDocuments({ unread: { $gt: 0 } }),
    conversations.countDocuments({ status: { $ne: "done" } }),
    lineStatus(),
    metaStatus(),
  ]);
  return c.json({
    conversations: list.map(toConversation),
    unreadCount,
    openCount,
    channels: { line: line.chat, messenger: meta.messenger, instagram: meta.instagram },
  });
});

/** จำนวนห้องที่ยังไม่อ่าน (แบดจ์ในเมนู) */
chatRoutes.get("/unread", async (c) => {
  const { conversations } = await cols();
  return c.json({ unreadCount: await conversations.countDocuments({ unread: { $gt: 0 } }) });
});

/** ดึงรูป/ไฟล์ที่ลูกค้าส่งมาจาก LINE (ต้องใช้ token ฝั่ง server) */
chatRoutes.get("/media/:messageId", async (c) => {
  const id = c.req.param("messageId");
  if (!/^\d{1,30}$/.test(id)) throw notFound("ไฟล์");
  const { messages } = await cols();
  const msg = await messages.findOne({ externalId: id, direction: "in", conversationId: { $regex: "^line-" } }, { projection: { fileName: 1 } });
  if (!msg) throw notFound("ไฟล์");
  const res = await fetchLineContent(id).catch(() => null);
  if (!res?.ok || !res.body) throw notFound("ไฟล์ (LINE อาจลบไฟล์นี้ไปแล้ว)");
  const headers: Record<string, string> = {
    "Content-Type": res.headers.get("content-type") ?? "application/octet-stream",
    "Cache-Control": "private, max-age=86400",
  };
  const len = res.headers.get("content-length");
  if (len) headers["Content-Length"] = len;
  if (msg.fileName) headers["Content-Disposition"] = `inline; filename*=UTF-8''${encodeURIComponent(msg.fileName)}`;
  return new Response(res.body, { headers });
});

/** ข้อความในห้อง (เก่า → ใหม่) */
chatRoutes.get("/:id", async (c) => {
  const id = c.req.param("id");
  const limit = Math.min(Math.max(Number(c.req.query("limit")) || 50, 1), 500);
  const { conversations, messages } = await cols();
  const conv = await conversations.findOne({ _id: id });
  if (!conv) throw notFound("ห้องแชท");
  const list = await messages.find({ conversationId: id }).sort({ at: -1, _id: -1 }).limit(limit + 1).toArray();
  const hasMore = list.length > limit;
  return c.json({
    conversation: toConversation(conv),
    messages: list.slice(0, limit).reverse().map((m) => toMessage(m, conv.channel)),
    hasMore,
  });
});

chatRoutes.post("/:id/messages", async (c) => {
  const { text } = parse(
    z.object({ text: z.string().trim().min(1, "พิมพ์ข้อความก่อนส่ง").max(5000, "ข้อความยาวเกิน 5,000 ตัวอักษร") }),
    await c.req.json(),
  );
  const id = c.req.param("id");
  const doc = await sendText(id, text, c.get("user").name);
  return c.json({ message: toMessage(doc, id.startsWith("line-") ? "line" : "messenger") });
});

chatRoutes.post("/:id/read", async (c) => {
  const { conversations } = await cols();
  const res = await conversations.updateOne({ _id: c.req.param("id") }, { $set: { unread: 0 } });
  if (!res.matchedCount) throw notFound("ห้องแชท");
  return c.json({ ok: true });
});

/** แก้ข้อมูลห้อง: ปิด/เปิดเคส, เบอร์โทร, โน้ต, ป้ายกำกับ */
chatRoutes.patch("/:id", async (c) => {
  const body = parse(
    z
      .object({
        status: z.enum(["open", "done"]),
        phone: z.union([z.literal(""), phoneSchema]),
        note: z.string().trim().max(1000, "โน้ตยาวเกิน 1,000 ตัวอักษร"),
        labels: z.array(z.enum(CHAT_LABEL_KEYS)).max(CHAT_LABEL_KEYS.length),
      })
      .partial()
      .strict(),
    await c.req.json(),
  );
  const id = c.req.param("id");
  const { conversations } = await cols();
  const conv = await conversations.findOne({ _id: id }, { projection: { status: 1 } });
  if (!conv) throw notFound("ห้องแชท");

  const user = c.get("user").name;
  const $set: Record<string, unknown> = { updatedAt: new Date() };
  const $unset: Record<string, ""> = {};
  if (body.phone !== undefined) $set["contact.phone"] = body.phone;
  if (body.note !== undefined) $set["contact.note"] = body.note;
  if (body.labels !== undefined) $set.labels = [...new Set(body.labels)];
  const statusChanged = body.status !== undefined && body.status !== (conv.status ?? "open");
  if (statusChanged) {
    $set.status = body.status;
    if (body.status === "done") Object.assign($set, { closedAt: new Date(), closedBy: user, unread: 0 });
    else Object.assign($unset, { closedAt: "", closedBy: "" });
  }
  const updated = await conversations.findOneAndUpdate({ _id: id }, Object.keys($unset).length ? { $set, $unset } : { $set }, { returnDocument: "after" });
  if (statusChanged) await saveEvent(id, body.status === "done" ? `${user} ปิดเคส` : `${user} เปิดเคสอีกครั้ง`, new Date());
  return c.json({ conversation: toConversation(updated!) });
});

/** ออเดอร์ของลูกค้า (จับคู่จากเบอร์โทรที่บันทึกไว้) */
chatRoutes.get("/:id/orders", async (c) => {
  const { conversations, orders } = await cols();
  const conv = await conversations.findOne({ _id: c.req.param("id") }, { projection: { contact: 1 } });
  if (!conv) throw notFound("ห้องแชท");
  const phone = conv.contact?.phone;
  if (!phone) return c.json({ phone: "", orders: [], count: 0, spent: 0 });
  const list = await orders
    .find({ "customer.phone": phone }, { projection: { items: 1, total: 1, status: 1, createdAt: 1, shipping: 1, customer: 1 } })
    .sort({ createdAt: -1 })
    .limit(20)
    .toArray();
  const SOLD = new Set(["paid", "packing", "shipped", "delivered"]);
  return c.json({
    phone,
    count: list.length,
    spent: list.filter((o) => SOLD.has(o.status)).reduce((n, o) => n + o.total, 0),
    orders: list.map((o) => ({
      orderNo: o._id,
      customer: o.customer.name,
      total: o.total,
      status: o.status,
      itemCount: o.items.reduce((n, i) => n + i.qty, 0),
      firstItem: o.items[0] ? { name: o.items[0].name, image: o.items[0].image } : null,
      tracking: o.shipping ? `${o.shipping.carrier} ${o.shipping.trackingNo}` : undefined,
      createdAt: o.createdAt,
    })),
  });
});
