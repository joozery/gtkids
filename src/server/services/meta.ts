import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { getIntegration } from "./integrations";

/**
 * Meta Graph API — Facebook Messenger + Instagram Direct (ผ่าน Page access token ตัวเดียวกัน)
 * ค่าตั้งจากหลังบ้าน: ตั้งค่า > การเชื่อมต่อ
 */
export const GRAPH = "https://graph.facebook.com/v21.0";

export const getMetaConfig = () => getIntegration("meta");

export async function metaStatus() {
  const c = await getMetaConfig();
  const messenger = Boolean(c.pageId && c.pageAccessToken && c.appSecret && c.verifyToken);
  return { messenger, instagram: messenger && Boolean(c.instagramAccountId) };
}

/** ตรวจ X-Hub-Signature-256 = "sha256=" + hex(HMAC-SHA256(appSecret, rawBody)) */
export async function verifyMetaSignature(rawBody: string, header: string | undefined) {
  const { appSecret } = await getMetaConfig();
  if (!appSecret || !header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", appSecret).update(rawBody).digest();
  const given = Buffer.from(header.slice(7), "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export type GraphError = { message: string; code?: number; error_subcode?: number };
export type GraphResult<T> = { ok: true; data: T } | { ok: false; status: number; error: GraphError };

export async function graph<T>(path: string, init: { method?: string; body?: unknown; token?: string; timeout?: number } = {}): Promise<GraphResult<T>> {
  const token = init.token ?? (await getMetaConfig()).pageAccessToken;
  if (!token) return { ok: false, status: 0, error: { message: "not_configured" } };
  try {
    const res = await fetch(`${GRAPH}${path}`, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers: { Authorization: `Bearer ${token}`, ...(init.body === undefined ? {} : { "Content-Type": "application/json" }) },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(init.timeout ?? 8_000),
    });
    const data = (await res.json().catch(() => ({}))) as T & { error?: GraphError };
    if (!res.ok || data.error) return { ok: false, status: res.status, error: data.error ?? { message: res.statusText } };
    return { ok: true, data };
  } catch (e) {
    return { ok: false, status: 0, error: { message: (e as Error).message } };
  }
}

export type MetaProfile = { name: string; pictureUrl?: string };

/** โปรไฟล์ลูกค้า — Messenger ใช้ PSID, Instagram ใช้ IGSID (อาจไม่ได้ถ้าแอปยังไม่ได้สิทธิ์) */
export async function getMetaProfile(channel: "messenger" | "instagram", id: string): Promise<MetaProfile | null> {
  if (channel === "messenger") {
    const r = await graph<{ first_name?: string; last_name?: string; name?: string; profile_pic?: string }>(
      `/${encodeURIComponent(id)}?fields=first_name,last_name,profile_pic`,
      { timeout: 5_000 },
    );
    if (!r.ok) return null;
    const name = [r.data.first_name, r.data.last_name].filter(Boolean).join(" ") || r.data.name;
    return name ? { name, pictureUrl: r.data.profile_pic } : null;
  }
  const r = await graph<{ name?: string; username?: string; profile_pic?: string }>(
    `/${encodeURIComponent(id)}?fields=name,username,profile_pic`,
    { timeout: 5_000 },
  );
  if (!r.ok) return null;
  const name = r.data.name || (r.data.username ? `@${r.data.username}` : "");
  return name ? { name, pictureUrl: r.data.profile_pic } : null;
}

/**
 * ส่งข้อความ (ทั้ง Messenger และ IG ใช้ endpoint เดียวกันของเพจ)
 * tag HUMAN_AGENT = ตอบหลัง 24 ชม. (ภายใน 7 วัน) — แอปต้องได้สิทธิ์ Human Agent จาก Meta
 */
export async function sendMetaText(recipientId: string, text: string, opts: { humanAgent?: boolean } = {}) {
  return sendMetaMessage(recipientId, { text }, opts);
}

type MetaSendResult = GraphResult<{ recipient_id: string; message_id: string }>;

/** message = { text } หรือ { attachment: { type, payload: { url } } } */
export async function sendMetaMessage(recipientId: string, message: unknown, opts: { humanAgent?: boolean } = {}): Promise<MetaSendResult> {
  const { pageId } = await getMetaConfig();
  if (!pageId) return { ok: false as const, status: 0, error: { message: "not_configured" } };
  return graph<{ recipient_id: string; message_id: string }>(`/${encodeURIComponent(pageId)}/messages`, {
    body: {
      recipient: { id: recipientId },
      messaging_type: opts.humanAgent ? "MESSAGE_TAG" : "RESPONSE",
      ...(opts.humanAgent ? { tag: "HUMAN_AGENT" } : {}),
      message,
    },
    timeout: 20_000,
  });
}

/** ส่งรูป/ไฟล์โดยอัปโหลดไฟล์ขึ้น Meta ตรงๆ (Messenger) — ไม่ต้องมี URL สาธารณะ */
export async function sendMetaUpload(
  recipientId: string,
  file: { type: "image" | "file"; data: ArrayBuffer; contentType: string; fileName: string },
  opts: { humanAgent?: boolean } = {},
): Promise<MetaSendResult> {
  const { pageId, pageAccessToken } = await getMetaConfig();
  if (!pageId || !pageAccessToken) return { ok: false, status: 0, error: { message: "not_configured" } };
  const form = new FormData();
  form.set("recipient", JSON.stringify({ id: recipientId }));
  form.set("messaging_type", opts.humanAgent ? "MESSAGE_TAG" : "RESPONSE");
  if (opts.humanAgent) form.set("tag", "HUMAN_AGENT");
  form.set("message", JSON.stringify({ attachment: { type: file.type, payload: { is_reusable: false } } }));
  form.set("filedata", new Blob([file.data], { type: file.contentType }), file.fileName);
  try {
    const res = await fetch(`${GRAPH}/${encodeURIComponent(pageId)}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${pageAccessToken}` },
      body: form,
      signal: AbortSignal.timeout(60_000),
    });
    const data = (await res.json().catch(() => ({}))) as { recipient_id: string; message_id: string; error?: GraphError };
    if (!res.ok || data.error) return { ok: false, status: res.status, error: data.error ?? { message: res.statusText } };
    return { ok: true, data };
  } catch (e) {
    return { ok: false, status: 0, error: { message: (e as Error).message } };
  }
}

/** ให้เพจส่ง webhook ข้อความมาที่แอปเรา */
export async function subscribePage() {
  const { pageId } = await getMetaConfig();
  if (!pageId) return { ok: false as const, status: 0, error: { message: "not_configured" } };
  return graph<{ success: boolean }>(
    `/${encodeURIComponent(pageId)}/subscribed_apps?subscribed_fields=messages,messaging_postbacks,message_echoes`,
    { method: "POST" },
  );
}

export async function getPageSubscription() {
  const { pageId } = await getMetaConfig();
  if (!pageId) return null;
  const r = await graph<{ data: { subscribed_fields?: string[] }[] }>(`/${encodeURIComponent(pageId)}/subscribed_apps`);
  return r.ok ? (r.data.data?.[0]?.subscribed_fields ?? []) : null;
}
