import { BrandIcon, type BrandId } from "@/components/icons/brand-icon";

export type Channel = "line" | "messenger" | "instagram";
export type ReplyMode = "open" | "response" | "human_agent" | "closed";

export const CHANNELS: Record<Channel, { label: string; short: string; icon: BrandId }> = {
  line: { label: "LINE OA", short: "LINE", icon: "line" },
  messenger: { label: "Facebook Messenger", short: "Facebook", icon: "messenger" },
  instagram: { label: "Instagram", short: "Instagram", icon: "instagram" },
};

export function ChannelIcon({ channel, size = 14, style }: { channel: Channel; size?: number; style?: React.CSSProperties }) {
  return <BrandIcon id={CHANNELS[channel].icon} size={size} style={style} />;
}

/** ข้อความอธิบายช่วงเวลาตอบของ Meta (Messenger / IG) */
export function replyNotice(mode: ReplyMode): { tone: "warn" | "closed"; text: string } | null {
  if (mode === "human_agent") {
    return { tone: "warn", text: "ลูกค้าทักมาเกิน 24 ชม. แล้ว — ส่งได้ด้วยสิทธิ์ Human Agent ของ Meta เท่านั้น (ถ้าแอปยังไม่ได้รับอนุมัติ จะส่งไม่ผ่าน)" };
  }
  if (mode === "closed") {
    return { tone: "closed", text: "เกิน 7 วันนับจากที่ลูกค้าทักล่าสุด — Meta ไม่อนุญาตให้ร้านส่งก่อน รอให้ลูกค้าทักกลับมา" };
  }
  return null;
}
