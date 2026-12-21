/** ป้ายกำกับแชท (ใช้ทั้ง server ตรวจค่า และ client แสดงผล) */
export const CHAT_LABELS = [
  { key: "interested", name: "สนใจสินค้า", color: "blue" },
  { key: "awaiting_payment", name: "รอโอนเงิน", color: "amber" },
  { key: "to_ship", name: "รอส่งของ", color: "indigo" },
  { key: "claim", name: "เคลม / คืนสินค้า", color: "red" },
  { key: "vip", name: "ลูกค้าประจำ", color: "green" },
] as const;

export type ChatLabelKey = (typeof CHAT_LABELS)[number]["key"];
export const CHAT_LABEL_KEYS = CHAT_LABELS.map((l) => l.key) as [ChatLabelKey, ...ChatLabelKey[]];
export const chatLabel = (key: string) => CHAT_LABELS.find((l) => l.key === key);
