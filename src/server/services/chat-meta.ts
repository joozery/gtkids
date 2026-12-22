import "server-only";
import { cols } from "../db";
import { ApiError } from "../errors";
import type { ChatChannel, ChatConversationDoc, ChatMessageDoc } from "../types";
import { ensureConversation, saveInbound, saveOutbound } from "./chat-core";
import { getMetaConfig, getMetaProfile, sendMetaMessage, sendMetaText, sendMetaUpload } from "./meta";

/* ── Meta (Messenger + Instagram): รับ webhook ────────────── */

type MetaAttachment = { type: string; payload?: { url?: string; title?: string; sticker_id?: number } };
type MetaMessaging = {
  sender: { id: string };
  recipient: { id: string };
  timestamp: number;
  message?: {
    mid: string;
    text?: string;
    attachments?: MetaAttachment[];
    is_echo?: boolean;
    app_id?: number;
    is_deleted?: boolean;
    is_unsupported?: boolean;
  };
  postback?: { mid?: string; title?: string; payload?: string };
};
export type MetaWebhook = { object: "page" | "instagram" | string; entry?: { id: string; time: number; messaging?: MetaMessaging[] }[] };

export const META_WINDOW_MS = 24 * 3600_000; // ตอบอิสระภายใน 24 ชม. หลังลูกค้าทักล่าสุด
export const HUMAN_AGENT_MS = 7 * 24 * 3600_000; // tag HUMAN_AGENT ได้ถึง 7 วัน

/** key กันบันทึกซ้ำ — ข้อความที่เราส่งเองจะเด้งกลับมาเป็น echo ด้วย mid เดียวกัน */
const midKey = (mid: string, i = 0) => `meta:${mid}${i ? `:${i}` : ""}`;

const ATTACHMENT_LABEL: Record<string, string> = {
  share: "โพสต์ที่แชร์",
  ig_reel: "รีลที่แชร์",
  reel: "รีลที่แชร์",
  story_mention: "แท็กร้านในสตอรี่",
  fallback: "ลิงก์ที่แชร์",
  template: "การ์ดข้อความ",
};

/** แปลงข้อความ Meta → เอกสารข้อความ (ข้อความ + ไฟล์แนบแต่ละชิ้นแยกเป็นคนละอัน) */
function toDocs(convId: string, m: NonNullable<MetaMessaging["message"]>, at: Date, direction: "in" | "out"): ChatMessageDoc[] {
  const base = { conversationId: convId, direction, externalId: m.mid, at };
  const docs: ChatMessageDoc[] = [];
  if (m.text) docs.push({ ...base, type: "text", text: m.text, webhookEventId: midKey(m.mid) });
  (m.attachments ?? []).forEach((a, i) => {
    const key = midKey(m.mid, docs.length ? i + 1 : i);
    const url = a.payload?.url;
    if (a.type === "image" || a.type === "video" || a.type === "audio") {
      docs.push({ ...base, type: a.type, mediaUrl: url, webhookEventId: key });
    } else if (a.type === "file") {
      docs.push({ ...base, type: "file", fileName: a.payload?.title ?? "ไฟล์", mediaUrl: url, webhookEventId: key });
    } else {
      docs.push({ ...base, type: url ? "file" : "event", fileName: ATTACHMENT_LABEL[a.type] ?? a.type, mediaUrl: url, text: url ? undefined : `ส่ง${ATTACHMENT_LABEL[a.type] ?? a.type}`, webhookEventId: key });
    }
  });
  if (!docs.length && m.is_unsupported) docs.push({ ...base, type: "event", text: "ลูกค้าส่งข้อความที่ยังไม่รองรับ (เปิดดูในแอป)", webhookEventId: midKey(m.mid) });
  return docs;
}

async function handleMessaging(channel: Exclude<ChatChannel, "line">, ev: MetaMessaging) {
  const at = new Date(ev.timestamp);
  const msg = ev.message;
  // echo = ข้อความที่เพจส่งออก → ลูกค้าคือผู้รับ
  const customerId = msg?.is_echo ? ev.recipient.id : ev.sender.id;
  if (await isOwnAccount(customerId)) return;
  const profile = () => getMetaProfile(channel, customerId);

  if (msg?.is_deleted) {
    // ลูกค้ายกเลิกการส่ง (IG)
    const { messages } = await cols();
    await messages.updateMany({ externalId: msg.mid }, { $set: { type: "event", text: "ลูกค้ายกเลิกการส่งข้อความนี้" }, $unset: { mediaUrl: "" } });
    return;
  }

  if (msg) {
    const convId = await ensureConversation(channel, customerId, at, profile);
    for (const doc of toDocs(convId, msg, at, msg.is_echo ? "out" : "in")) {
      if (msg.is_echo) {
        // ตอบจากที่อื่น (Meta Business Suite / แอป IG) — ที่ส่งจากหลังบ้านเราถูกบันทึกไว้แล้ว (mid ซ้ำ → ข้าม)
        await saveOutbound(convId, { ...doc, sentBy: channel === "instagram" ? "แอป Instagram" : "Meta Business Suite", via: "external" });
      } else {
        await saveInbound(convId, doc);
      }
    }
    return;
  }

  if (ev.postback) {
    const convId = await ensureConversation(channel, customerId, at, profile);
    await saveInbound(convId, {
      conversationId: convId,
      direction: "in",
      type: "text",
      text: `▶ กดปุ่ม: ${ev.postback.title ?? ev.postback.payload ?? ""}`,
      webhookEventId: ev.postback.mid ? midKey(ev.postback.mid) : undefined,
      at,
    });
  }
  // read / delivery / reaction — ไม่บันทึก
}

export async function handleMetaWebhook(body: MetaWebhook) {
  const channel = body.object === "page" ? "messenger" : body.object === "instagram" ? "instagram" : null;
  if (!channel) return;
  for (const entry of body.entry ?? []) {
    for (const ev of entry.messaging ?? []) {
      try {
        await handleMessaging(channel, ev);
      } catch (err) {
        console.error(`[chat:${channel}] handle event failed:`, (err as Error).message);
      }
    }
  }
}

/* ── Meta: ส่งข้อความ ─────────────────────────────────────── */

/** ช่วงเวลาที่ยังตอบได้ตามนโยบาย Meta */
export function metaReplyMode(lastInboundAt: Date | undefined, now = Date.now()): "response" | "human_agent" | "closed" {
  if (!lastInboundAt) return "closed";
  const age = now - lastInboundAt.getTime();
  return age <= META_WINDOW_MS ? "response" : age <= HUMAN_AGENT_MS ? "human_agent" : "closed";
}

export async function sendMetaChatText(conv: ChatConversationDoc, text: string): Promise<Pick<ChatMessageDoc, "via" | "externalId" | "webhookEventId">> {
  const mode = assertCanReply(conv);
  return sentResult(await sendMetaText(conv.externalId, text, { humanAgent: mode === "human_agent" }), mode);
}

/**
 * ส่งรูป/ไฟล์
 *  - Messenger: อัปโหลดไฟล์ขึ้น Meta ตรงๆ
 *  - Instagram: Meta ดึงรูปจาก URL สาธารณะ / ไฟล์อื่นส่งเป็นลิงก์ (IG ไม่รองรับไฟล์แนบทั่วไป)
 */
export async function sendMetaChatAttachment(
  conv: ChatConversationDoc,
  file: { type: "image" | "file"; data: ArrayBuffer; contentType: string; fileName: string; publicUrl: string },
): Promise<Pick<ChatMessageDoc, "via" | "externalId" | "webhookEventId">> {
  const mode = assertCanReply(conv);
  const opts = { humanAgent: mode === "human_agent" };
  if (conv.channel === "messenger") return sentResult(await sendMetaUpload(conv.externalId, file, opts), mode);
  const message =
    file.type === "image" ? { attachment: { type: "image", payload: { url: file.publicUrl } } } : { text: `📎 ${file.fileName}\n${file.publicUrl}` };
  return sentResult(await sendMetaMessage(conv.externalId, message, opts), mode);
}

function assertCanReply(conv: ChatConversationDoc) {
  const mode = metaReplyMode(conv.lastInboundAt);
  if (mode === "closed") {
    throw new ApiError(409, "window_closed", "ลูกค้าทักมานานเกิน 7 วัน — Meta ไม่อนุญาตให้ร้านส่งข้อความก่อน รอให้ลูกค้าทักกลับมา");
  }
  return mode;
}

function sentResult(res: Awaited<ReturnType<typeof sendMetaText>>, mode: "response" | "human_agent") {
  if (!res.ok) {
    const { code, error_subcode: sub, message } = res.error;
    const msg =
      message === "not_configured"
        ? "ยังไม่ได้ตั้งค่า Facebook ในหน้าการเชื่อมต่อ"
        : code === 190
          ? "Page access token หมดอายุหรือไม่ถูกต้อง — ใส่ใหม่ที่ ตั้งค่า > การเชื่อมต่อ"
          : mode === "human_agent" && (code === 10 || code === 200 || sub === 2018278 || sub === 2534022)
            ? "เกิน 24 ชม. แล้ว — ต้องได้สิทธิ์ Human Agent จาก Meta ก่อนจึงจะตอบได้ (หรือรอลูกค้าทักกลับ)"
            : code === 10 || sub === 2018278
              ? "อยู่นอกช่วงเวลาที่ Meta อนุญาตให้ตอบ"
              : code === 551 || sub === 1545041
                ? "ลูกค้ารายนี้รับข้อความไม่ได้ในขณะนี้"
                : `Meta ไม่ยอมส่งข้อความ: ${message}`;
    throw new ApiError(502, "meta_send_failed", msg);
  }
  // บันทึก mid ไว้ → echo ที่เด้งกลับมาจะถูกข้าม
  return { via: mode, externalId: res.data.message_id, webhookEventId: midKey(res.data.message_id) };
}

/** บัญชีของร้านเอง (เพจ / IG ร้าน) — ไม่สร้างห้องแชทกับตัวเอง */
async function isOwnAccount(id: string) {
  const c = await getMetaConfig();
  return id === c.pageId || id === c.instagramAccountId;
}

