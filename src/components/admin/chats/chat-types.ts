import type { OrderStatus } from "@/lib/types";
import type { Channel, ReplyMode } from "./channels";

export type Conversation = {
  id: string;
  channel: Channel;
  name: string;
  pictureUrl?: string;
  blocked: boolean;
  unread: number;
  lastMessage?: { text: string; direction: "in" | "out"; at: string; sentBy?: string };
  lastInboundAt?: string;
  createdAt: string;
  replyMode: ReplyMode;
  status: "open" | "done";
  closedAt?: string;
  closedBy?: string;
  contact: { phone: string; note: string };
  labels: string[];
};

export type Message = {
  id: string;
  direction: "in" | "out";
  type: "text" | "image" | "video" | "audio" | "file" | "sticker" | "location" | "event";
  text?: string;
  mediaUrl?: string;
  fileName?: string;
  sticker?: { packageId: string; stickerId: string };
  location?: { title?: string; address?: string; latitude: number; longitude: number };
  sentBy?: string;
  via?: "reply" | "push" | "response" | "human_agent" | "external";
  at: string;
  pending?: boolean;
};

export type ListRes = {
  conversations: Conversation[];
  nextCursor: string | null;
  unreadCount: number;
  openCount: number;
  channels: Record<Channel, boolean>;
};
export type ThreadRes = { conversation: Conversation; messages: Message[]; hasMore: boolean };
export type OrdersRes = {
  phone: string;
  count: number;
  spent: number;
  orders: {
    orderNo: string;
    customer: string;
    total: number;
    status: OrderStatus;
    itemCount: number;
    firstItem: { name: string; image: string } | null;
    tracking?: string;
    createdAt: string;
  }[];
};

const tz = "Asia/Bangkok";
export const timeFmt = new Intl.DateTimeFormat("th-TH", { hour: "2-digit", minute: "2-digit", timeZone: tz });
const dayFmt = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", timeZone: tz });
export const dateFmt = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short", year: "2-digit", timeZone: tz });
const longDayFmt = new Intl.DateTimeFormat("th-TH", { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: tz });
export const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: tz });

/** เวลาในรายการแชท: วันนี้ = เวลา, เมื่อวาน, หรือวันที่ */
export function shortTime(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  const k = dayKey(d);
  if (k === dayKey(new Date())) return timeFmt.format(d);
  if (k === dayKey(new Date(Date.now() - 86_400_000))) return "เมื่อวาน";
  return dayFmt.format(d);
}

/** หัวคั่นวันในห้องแชท */
export function dayLabel(iso: string) {
  const d = new Date(iso);
  const k = dayKey(d);
  if (k === dayKey(new Date())) return "วันนี้";
  if (k === dayKey(new Date(Date.now() - 86_400_000))) return "เมื่อวาน";
  return longDayFmt.format(d);
}

/** ตัวอักษรแรกของชื่อ — ข้ามสระหน้า (เ แ โ ใ ไ) ให้ได้พยัญชนะ */
export const initial = (name: string) => name.trim().replace(/^[เแโใไ]/, "").slice(0, 1).toUpperCase() || "?";

/** วัน + เวลา เช่น "วันนี้ 14:25", "เมื่อวาน 09:10", "18 ธ.ค. 10:45" */
export function whenText(iso: string) {
  const d = new Date(iso);
  const day = shortTime(iso);
  const t = timeFmt.format(d);
  return day === t ? `วันนี้ ${t}` : `${day} ${t}`;
}
