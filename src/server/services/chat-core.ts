import "server-only";
import { MongoServerError } from "mongodb";
import { cols } from "../db";
import type { ChatChannel, ChatMessageDoc } from "../types";

/** ส่วนกลางของกล่องแชท — ใช้ร่วมกันทุกช่องทาง (LINE / Messenger / Instagram) */

export const CHANNEL_PREFIX: Record<ChatChannel, string> = { line: "line", messenger: "fb", instagram: "ig" };
export const CHANNEL_FALLBACK_NAME: Record<ChatChannel, string> = { line: "ลูกค้า LINE", messenger: "ลูกค้า Facebook", instagram: "ลูกค้า Instagram" };
export const conversationId = (channel: ChatChannel, externalId: string) => `${CHANNEL_PREFIX[channel]}-${externalId}`;

const PROFILE_TTL_MS = 24 * 3600_000;

/** ข้อความสั้นๆ ไว้แสดงในรายการแชท */
export function previewText(m: Pick<ChatMessageDoc, "type" | "text" | "fileName">) {
  switch (m.type) {
    case "text":
      return m.text ?? "";
    case "image":
      return "📷 รูปภาพ";
    case "video":
      return "🎬 วิดีโอ";
    case "audio":
      return "🎤 ข้อความเสียง";
    case "file":
      return `📎 ${m.fileName ?? "ไฟล์"}`;
    case "sticker":
      return "😊 สติกเกอร์";
    case "location":
      return "📍 ตำแหน่งที่ตั้ง";
    default:
      return m.text ?? "";
  }
}

export const isDup = (e: unknown) => e instanceof MongoServerError && e.code === 11000;
export function ignoreDup(e: unknown) {
  if (isDup(e)) return;
  throw e;
}

/**
 * สร้างห้องแชทถ้ายังไม่มี + อัปเดตโปรไฟล์ (ดึงใหม่วันละครั้ง)
 */
export async function ensureConversation(
  channel: ChatChannel,
  externalId: string,
  at: Date,
  fetchProfile: () => Promise<{ name: string; pictureUrl?: string } | null>,
) {
  const { conversations } = await cols();
  const _id = conversationId(channel, externalId);
  const existing = await conversations.findOne({ _id }, { projection: { profileAt: 1 } });
  const stale = !existing?.profileAt || Date.now() - existing.profileAt.getTime() > PROFILE_TTL_MS;
  const profile = stale ? await fetchProfile().catch(() => null) : null;

  await conversations.updateOne(
    { _id },
    {
      $setOnInsert: {
        channel,
        externalId,
        unread: 0,
        blocked: false,
        createdAt: at,
        ...(profile ? {} : { name: CHANNEL_FALLBACK_NAME[channel] }),
      },
      $set: { updatedAt: new Date(), ...(profile ? { name: profile.name, pictureUrl: profile.pictureUrl, profileAt: new Date() } : {}) },
    },
    { upsert: true },
  );
  return _id;
}

/** ข้อความจากลูกค้า → นับยังไม่อ่าน. คืน false ถ้าเป็นข้อความซ้ำ */
export async function saveInbound(convId: string, doc: ChatMessageDoc, extra: Record<string, unknown> = {}) {
  const { conversations, messages } = await cols();
  try {
    await messages.insertOne(doc);
  } catch (e) {
    if (isDup(e)) return false;
    throw e;
  }
  await conversations.updateOne(
    { _id: convId },
    {
      $inc: { unread: 1 },
      $unset: { closedAt: "", closedBy: "" },
      $set: {
        status: "open",
        blocked: false,
        lastMessage: { text: previewText(doc), direction: "in", at: doc.at },
        lastInboundAt: doc.at,
        updatedAt: new Date(),
        ...extra,
      },
    },
  );
  return true;
}

/** ข้อความขาออก (จากหลังบ้านเรา หรือจากแอปอื่น เช่น Meta Business Suite). คืน false ถ้าซ้ำ */
export async function saveOutbound(convId: string, doc: ChatMessageDoc) {
  const { conversations, messages } = await cols();
  try {
    await messages.insertOne(doc);
  } catch (e) {
    if (isDup(e)) return false;
    throw e;
  }
  await conversations.updateOne(
    { _id: convId },
    { $set: { unread: 0, lastMessage: { text: previewText(doc), direction: "out", at: doc.at, sentBy: doc.sentBy }, updatedAt: new Date() } },
  );
  return true;
}

/** เหตุการณ์ในห้อง (เพิ่มเพื่อน / บล็อก / ฯลฯ) */
export async function saveEvent(convId: string, text: string, at: Date, eventKey?: string) {
  const { messages } = await cols();
  await messages.insertOne({ conversationId: convId, direction: "in", type: "event", text, webhookEventId: eventKey, at }).catch(ignoreDup);
}
