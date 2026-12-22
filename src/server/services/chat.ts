import "server-only";
import { cols } from "../db";
import { ApiError, notFound } from "../errors";
import type { ChatConversationDoc, ChatMessageDoc } from "../types";
import { saveOutbound } from "./chat-core";
import { sendLineMessages, sendLineText } from "./chat-line";
import { metaReplyMode, sendMetaChatAttachment, sendMetaChatText } from "./chat-meta";
import { CHAT_IMAGE_TYPES, chatPublicBase, isReachableUrl, saveChatFile } from "./storage";

/**
 * กล่องแชทรวม — ส่งข้อความจากหลังบ้านไปตามช่องทางของห้อง
 *   chat-core.ts  ส่วนกลาง (บันทึกข้อความ, ห้องแชท)
 *   chat-line.ts  LINE webhook + ส่ง
 *   chat-meta.ts  Messenger / Instagram webhook + ส่ง
 */
export async function sendText(convId: string, text: string, sentBy: string) {
  const { conversations } = await cols();
  const conv = await conversations.findOne({ _id: convId });
  if (!conv) throw notFound("ห้องแชท");
  if (conv.blocked) throw new ApiError(409, "blocked", "ลูกค้าบล็อกร้านอยู่ ส่งข้อความไม่ได้");

  const sent = conv.channel === "line" ? await sendLineText(conv, text) : await sendMetaChatText(conv, text);
  const doc: ChatMessageDoc = { conversationId: convId, direction: "out", type: "text", text, sentBy, at: new Date(), ...sent };
  await saveOutbound(convId, doc);
  return doc;
}

/** LINE ให้รูปพรีวิวไม่เกิน 1MB (เบราว์เซอร์ย่อรูปก่อนส่งอยู่แล้ว) */
const LINE_IMAGE_MAX = 1024 * 1024;

/**
 * ส่งรูป/ไฟล์ — เก็บไฟล์ไว้ที่ storage ของเรา (หลังบ้านเปิดดูย้อนหลังได้) แล้วส่งตามช่องทาง
 * LINE และ IG ต้องให้ LINE/Meta ดึงไฟล์จาก URL https สาธารณะ — Messenger อัปโหลดตรง
 */
export async function sendAttachment(
  convId: string,
  file: { data: ArrayBuffer; contentType: string; fileName: string },
  sentBy: string,
  origin: string,
) {
  const { conversations } = await cols();
  const conv = await conversations.findOne({ _id: convId });
  if (!conv) throw notFound("ห้องแชท");
  if (conv.blocked) throw new ApiError(409, "blocked", "ลูกค้าบล็อกร้านอยู่ ส่งข้อความไม่ได้");
  const type: "image" | "file" = CHAT_IMAGE_TYPES[file.contentType] ? "image" : "file";
  if (conv.channel === "line" && type === "image" && file.data.byteLength > LINE_IMAGE_MAX) {
    throw new ApiError(400, "too_large", "รูปที่ส่งทาง LINE ต้องไม่เกิน 1MB");
  }
  if (conv.channel !== "messenger" && conv.channel !== "line" && conv.channel !== "instagram") throw notFound("ห้องแชท");

  const needsUrl = conv.channel !== "messenger";
  if (needsUrl && !isReachableUrl(chatPublicBase(origin))) {
    throw new ApiError(
      400,
      "not_public",
      `${conv.channel === "line" ? "LINE" : "Instagram"} ต้องดึงไฟล์จากลิงก์ https ที่เปิดได้จากภายนอก — ตั้งค่า Cloudflare R2 หรือเปิดหลังบ้านผ่านโดเมนจริง (https) ก่อน`,
    );
  }

  const stored = await saveChatFile(file.data, file.contentType, origin);
  const name = file.fileName.slice(0, 200) || "ไฟล์";
  const sent =
    conv.channel === "line"
      ? await sendLineMessages(
          conv,
          type === "image"
            ? [{ type: "image", originalContentUrl: stored.publicUrl, previewImageUrl: stored.publicUrl }]
            : [{ type: "text", text: `📎 ${name}\n${stored.publicUrl}` }],
        )
      : await sendMetaChatAttachment(conv, { type, data: file.data, contentType: file.contentType, fileName: name, publicUrl: stored.publicUrl });

  const doc: ChatMessageDoc = {
    conversationId: convId,
    direction: "out",
    type,
    mediaUrl: stored.url,
    fileName: type === "file" ? name : undefined,
    sentBy,
    at: new Date(),
    ...sent,
  };
  await saveOutbound(convId, doc);
  return doc;
}

export function toConversation(c: ChatConversationDoc) {
  return {
    id: c._id,
    channel: c.channel,
    name: c.name,
    pictureUrl: c.pictureUrl,
    blocked: Boolean(c.blocked),
    unread: c.unread ?? 0,
    lastMessage: c.lastMessage,
    lastInboundAt: c.lastInboundAt,
    createdAt: c.createdAt,
    status: c.status ?? "open",
    closedAt: c.closedAt,
    closedBy: c.closedBy,
    contact: { phone: c.contact?.phone ?? "", note: c.contact?.note ?? "" },
    labels: c.labels ?? [],
    // Messenger / IG: ตอบได้แค่ช่วงเวลาที่ Meta อนุญาต
    replyMode: c.channel === "line" ? ("open" as const) : metaReplyMode(c.lastInboundAt),
  };
}

export type ConversationSummary = ReturnType<typeof toConversation>;

export function toMessage(m: ChatMessageDoc & { _id?: unknown }, channel: ChatConversationDoc["channel"]) {
  // ไฟล์ใน LINE ต้องดึงผ่าน server เรา (ต้องใช้ token) — ของ Meta เป็น URL ตรง
  const lineMedia = channel === "line" && m.direction === "in" && m.externalId && ["image", "video", "audio", "file"].includes(m.type);
  return {
    id: String(m._id),
    direction: m.direction,
    type: m.type,
    text: m.text,
    mediaUrl: m.mediaUrl ?? (lineMedia ? `/api/admin/chats/media/${m.externalId}` : undefined),
    fileName: m.fileName,
    sticker: m.sticker,
    location: m.location,
    sentBy: m.sentBy,
    via: m.via,
    at: m.at,
  };
}
