import { Hono } from "hono";
import { lineStatus, verifyLineSignature } from "../services/line";
import { metaStatus, getMetaConfig, verifyMetaSignature } from "../services/meta";
import { handleLineEvents, type LineEvent } from "../services/chat-line";
import { handleMetaWebhook, type MetaWebhook } from "../services/chat-meta";

/** Webhook จากแพลตฟอร์มแชท — ทุกตัวตรวจลายเซ็นก่อนเชื่อข้อมูล */
export const webhookRoutes = new Hono();

async function readJson<T>(raw: string): Promise<T | null> {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/** LINE Messaging API — ตั้งใน LINE Developers > Messaging API > Webhook URL */
webhookRoutes.post("/line", async (c) => {
  if (!(await lineStatus()).chat) return c.json({ error: "not_configured" }, 503);
  const raw = await c.req.text();
  if (!(await verifyLineSignature(raw, c.req.header("x-line-signature")))) return c.json({ error: "bad_signature" }, 401);
  const body = await readJson<{ events?: LineEvent[] }>(raw);
  if (!body) return c.json({ error: "bad_json" }, 400);
  // ปุ่ม "Verify" ใน LINE Developers ส่ง events ว่างมา — ตอบ 200 ก็พอ
  if (body.events?.length) await handleLineEvents(body.events);
  return c.json({ ok: true });
});

/** Meta (Messenger + Instagram) — ยืนยัน webhook: ตอบ hub.challenge ถ้า verify token ตรง */
webhookRoutes.get("/meta", async (c) => {
  const { verifyToken } = await getMetaConfig();
  const ok = c.req.query("hub.mode") === "subscribe" && Boolean(verifyToken) && c.req.query("hub.verify_token") === verifyToken;
  return ok ? c.text(c.req.query("hub.challenge") ?? "") : c.text("forbidden", 403);
});

webhookRoutes.post("/meta", async (c) => {
  if (!(await metaStatus()).messenger) return c.json({ error: "not_configured" }, 503);
  const raw = await c.req.text();
  if (!(await verifyMetaSignature(raw, c.req.header("x-hub-signature-256")))) return c.json({ error: "bad_signature" }, 401);
  const body = await readJson<MetaWebhook>(raw);
  if (!body) return c.json({ error: "bad_json" }, 400);
  await handleMetaWebhook(body);
  return c.text("EVENT_RECEIVED");
});
