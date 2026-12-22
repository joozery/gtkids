import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { getIntegration } from "./integrations";

/**
 * LINE Messaging API — ค่าตั้งจากหลังบ้าน (ตั้งค่าร้าน > การเชื่อมต่อ) หรือ .env
 *  - แจ้งเตือนออเดอร์: channelAccessToken + notifyTo (userId / groupId ที่รับข้อความ)
 *  - แชทลูกค้า: channelAccessToken + channelSecret (ตรวจลายเซ็น webhook)
 * ไม่ตั้งค่า = ข้ามเงียบๆ — การแจ้งเตือนต้องไม่ทำให้การสั่งซื้อล้ม
 */
const LINE_API = "https://api.line.me/v2/bot";
const LINE_DATA_API = "https://api-data.line.me/v2/bot";

export const getLineConfig = () => getIntegration("line");

export async function lineStatus() {
  const c = await getLineConfig();
  return { notify: Boolean(c.channelAccessToken && c.notifyTo), chat: Boolean(c.channelAccessToken && c.channelSecret) };
}

type LineResult = { ok: true } | { ok: false; status: number; error: string };

async function lineFetch(url: string, init: { method?: string; body?: unknown; token?: string; timeout?: number } = {}) {
  const token = init.token ?? (await getLineConfig()).channelAccessToken;
  if (!token) throw new Error("not_configured");
  return fetch(url, {
    method: init.method ?? (init.body === undefined ? "GET" : "POST"),
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    signal: AbortSignal.timeout(init.timeout ?? 8_000),
  });
}

async function postLine(path: string, body: unknown): Promise<LineResult> {
  try {
    const res = await lineFetch(`${LINE_API}${path}`, { body });
    if (res.ok) return { ok: true };
    const data = (await res.json().catch(() => ({}))) as { message?: string };
    return { ok: false, status: res.status, error: data.message ?? res.statusText };
  } catch (e) {
    return { ok: false, status: 0, error: (e as Error).message };
  }
}

/* ── แจ้งเตือนเจ้าของร้าน ─────────────────────────────────── */

export async function pushLine(text: string): Promise<{ ok: boolean; error?: string }> {
  const { notifyTo } = await getLineConfig().catch(() => ({ notifyTo: undefined }));
  if (!notifyTo) return { ok: false, error: "not_configured" };
  const res = await postLine("/message/push", { to: notifyTo, messages: [{ type: "text", text: text.slice(0, 4900) }] });
  if (!res.ok) {
    console.warn("[line] push failed:", res.status, res.error);
    return { ok: false, error: `${res.status} ${res.error}` };
  }
  return { ok: true };
}

/** ยิงแล้วไม่รอ */
export function notifyLine(text: string) {
  void pushLine(text).catch(() => {});
}

/* ── แชทลูกค้า (webhook + reply/push) ─────────────────────── */

/** ตรวจ x-line-signature = base64(HMAC-SHA256(channelSecret, rawBody)) */
export async function verifyLineSignature(rawBody: string, signature: string | undefined) {
  const { channelSecret } = await getLineConfig();
  if (!channelSecret || !signature) return false;
  const expected = createHmac("sha256", channelSecret).update(rawBody).digest();
  const given = Buffer.from(signature, "base64");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export type LineProfile = { displayName: string; pictureUrl?: string };

export async function getLineProfile(userId: string): Promise<LineProfile | null> {
  try {
    const res = await lineFetch(`${LINE_API}/profile/${encodeURIComponent(userId)}`, { timeout: 5_000 });
    if (!res.ok) return null;
    return (await res.json()) as LineProfile;
  } catch {
    return null;
  }
}

export type LineOutMessage = { type: "text"; text: string } | { type: "image"; originalContentUrl: string; previewImageUrl: string };

/** ตอบด้วย reply token (ฟรี ไม่นับโควตา — ใช้ได้ครั้งเดียว ต้องใช้ไม่นานหลังลูกค้าทัก) */
export const replyLine = (replyToken: string, messages: LineOutMessage[]) => postLine("/message/reply", { replyToken, messages });

/** ส่งหาลูกค้าเมื่อไหร่ก็ได้ (นับโควตาข้อความของ LINE OA) */
export const pushLineTo = (to: string, messages: LineOutMessage[]) => postLine("/message/push", { to, messages });

/** ดึงไฟล์ (รูป/วิดีโอ/เสียง/ไฟล์) ที่ลูกค้าส่งมา — LINE เก็บไว้ช่วงเวลาหนึ่งเท่านั้น */
export function fetchLineContent(messageId: string) {
  return lineFetch(`${LINE_DATA_API}/message/${encodeURIComponent(messageId)}/content`, { timeout: 20_000 });
}

/** ทดสอบ token — คืนชื่อ LINE OA */
export async function getLineBotInfo(token?: string) {
  const res = await lineFetch(`${LINE_API}/info`, { token, timeout: 5_000 });
  if (!res.ok) return null;
  return (await res.json()) as { displayName: string; basicId: string; pictureUrl?: string };
}
