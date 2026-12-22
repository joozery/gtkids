import "server-only";
import { cols } from "../db";
import { ApiError } from "../errors";
import type { ChatConversationDoc, ChatMessageDoc } from "../types";
import { conversationId, ensureConversation, saveEvent, saveInbound } from "./chat-core";
import { getLineProfile, pushLineTo, replyLine, type LineOutMessage } from "./line";

/* ── LINE: รับ webhook ───────────────────────────────────── */

type LineMessage = {
  id: string;
  type: string;
  text?: string;
  fileName?: string;
  packageId?: string;
  stickerId?: string;
  title?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  contentProvider?: { type: "line" | "external"; originalContentUrl?: string };
};
export type LineEvent = {
  type: string;
  webhookEventId?: string;
  timestamp: number;
  source?: { type: "user" | "group" | "room"; userId?: string };
  replyToken?: string;
  message?: LineMessage;
  deliveryContext?: { isRedelivery?: boolean };
};

const REPLY_TOKEN_TTL_MS = 50_000; // LINE ให้ใช้ reply token ได้ไม่นาน — เผื่อไว้

function toMessageDoc(convId: string, e: LineEvent, m: LineMessage): ChatMessageDoc {
  const base = { conversationId: convId, direction: "in" as const, externalId: m.id, webhookEventId: e.webhookEventId, at: new Date(e.timestamp) };
  switch (m.type) {
    case "text":
      return { ...base, type: "text", text: m.text ?? "" };
    case "image":
    case "video":
    case "audio":
      return { ...base, type: m.type, mediaUrl: m.contentProvider?.type === "external" ? m.contentProvider.originalContentUrl : undefined };
    case "file":
      return { ...base, type: "file", fileName: m.fileName };
    case "sticker":
      return { ...base, type: "sticker", sticker: { packageId: m.packageId ?? "", stickerId: m.stickerId ?? "" } };
    case "location":
      return { ...base, type: "location", location: { title: m.title, address: m.address, latitude: m.latitude ?? 0, longitude: m.longitude ?? 0 } };
    default:
      return { ...base, type: "event", text: `ลูกค้าส่งข้อความประเภท ${m.type} (ยังไม่รองรับการแสดงผล)` };
  }
}

const lineProfile = (userId: string) => async () => {
  const p = await getLineProfile(userId);
  return p ? { name: p.displayName, pictureUrl: p.pictureUrl } : null;
};

export async function handleLineEvents(events: LineEvent[]) {
  for (const e of events) {
    const userId = e.source?.type === "user" ? e.source.userId : undefined;
    if (!userId) continue; // แชทกลุ่ม/ห้อง ยังไม่รองรับ
    const at = new Date(e.timestamp);
    try {
      if (e.type === "message" && e.message) {
        const convId = await ensureConversation("line", userId, at, lineProfile(userId));
        // webhook ที่ส่งซ้ำ (redelivery) reply token ใช้ไม่ได้แล้ว
        const token = e.deliveryContext?.isRedelivery ? undefined : e.replyToken;
        await saveInbound(convId, toMessageDoc(convId, e, e.message), token ? { replyToken: { token, at } } : {});
      } else if (e.type === "follow") {
        const convId = await ensureConversation("line", userId, at, lineProfile(userId));
        const { conversations } = await cols();
        await saveEvent(convId, "เพิ่มร้านเป็นเพื่อน", at, e.webhookEventId);
        await conversations.updateOne({ _id: convId }, { $set: { blocked: false, updatedAt: new Date() } });
        await conversations.updateOne(
          { _id: convId, $or: [{ lastMessage: { $exists: false } }, { "lastMessage.at": { $lt: at } }] },
          { $set: { lastMessage: { text: "เพิ่มร้านเป็นเพื่อน", direction: "in", at } } },
        );
      } else if (e.type === "unfollow") {
        const { conversations } = await cols();
        const convId = conversationId("line", userId);
        const res = await conversations.updateOne({ _id: convId }, { $set: { blocked: true, updatedAt: new Date() }, $unset: { replyToken: "" } });
        if (res.matchedCount) await saveEvent(convId, "ลูกค้าบล็อกร้าน / เลิกเป็นเพื่อน", at, e.webhookEventId);
      }
    } catch (err) {
      console.error("[chat:line] handle event failed:", e.type, (err as Error).message);
    }
  }
}

/* ── LINE: ส่งข้อความ ─────────────────────────────────────── */

/** ใช้ reply token ก่อน (ฟรี) ถ้ายังสด ไม่งั้น push (นับโควตา) */
export async function sendLineText(conv: ChatConversationDoc, text: string): Promise<Pick<ChatMessageDoc, "via">> {
  return sendLineMessages(conv, [{ type: "text", text }]);
}

export async function sendLineMessages(conv: ChatConversationDoc, out: LineOutMessage[]): Promise<Pick<ChatMessageDoc, "via">> {
  const { conversations } = await cols();
  // ดึง token ออกแบบ atomic กันสองคนใช้ token เดียวกัน
  const claimed = await conversations.findOneAndUpdate(
    { _id: conv._id, "replyToken.at": { $gte: new Date(Date.now() - REPLY_TOKEN_TTL_MS) } },
    { $unset: { replyToken: "" } },
    { projection: { replyToken: 1 } },
  );
  if (claimed?.replyToken) {
    const r = await replyLine(claimed.replyToken.token, out);
    if (r.ok) return { via: "reply" };
  }
  const res = await pushLineTo(conv.externalId, out);
  if (!res.ok) {
    const msg =
      res.status === 429
        ? "โควตาข้อความ LINE OA เดือนนี้หมดแล้ว หรือส่งถี่เกินไป"
        : res.status === 400 || res.status === 403
          ? `LINE ไม่ยอมส่งข้อความ (${res.error})`
          : `ส่งข้อความไม่สำเร็จ: ${res.error}`;
    throw new ApiError(502, "line_send_failed", msg);
  }
  return { via: "push" };
}
