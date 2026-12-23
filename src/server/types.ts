import type {
  Badge,
  ContactChannel,
  DaySchedule,
  FaqItem,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  ShippingAddress,
  SizeChart,
  StorefrontSettings,
} from "@/lib/types";

export type CategoryDoc = { _id: string; name: string; image: string; sort: number };

export type ProductDoc = {
  _id: string; // slug
  name: string;
  description: string;
  category: string;
  images: string[];
  badge?: Badge;
  bestSeller: boolean;
  active: boolean;
  sort: number;
  createdAt: Date;
  updatedAt: Date;
};

/** 1 เอกสารต่อ 1 SKU — สต็อกอยู่ในเอกสารเดียวเพื่อให้ $inc เป็น atomic */
export type VariantDoc = {
  _id: string; // SKU
  productId: string;
  color: string;
  pattern?: string;
  size: string;
  price: number;
  compareAt?: number;
  stock: number;
  lowStock: number; // แจ้งเตือนเมื่อ stock <= ค่านี้
  active: boolean;
  sort: number;
  updatedAt: Date;
};

export type StockReason = "order" | "cancel" | "expire" | "adjust" | "scan" | "api" | "create";

export type MovementDoc = {
  sku: string;
  delta: number;
  after: number;
  reason: StockReason;
  ref?: string;
  note?: string;
  by?: string;
  at: Date;
};

export type SlipCheck = {
  /** valid = ผ่านทุกเงื่อนไข · invalid = ไม่ผ่าน (ดู code/message) · error = ตรวจไม่ได้ (ระบบ/โควต้า) */
  status: "valid" | "invalid" | "error";
  code?: string;
  message: string;
  transRef?: string;
  amount?: number;
  paidAt?: Date;
  senderName?: string;
  receiverName?: string;
  checkedAt: Date;
};

export type OrderHistory = { status: OrderStatus; at: Date; by?: string; note?: string };

export type OrderDoc = {
  _id: string; // order number e.g. GT261218001
  accessToken: string;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  /** ค่าธรรมเนียมเก็บเงินปลายทาง (รวมอยู่ใน total) */
  codFee?: number;
  total: number;
  customer: { name: string; phone: string; contact: ContactChannel };
  address: ShippingAddress;
  note?: string;
  payment: {
    method: PaymentMethod;
    slipKey?: string;
    slipUploadedAt?: Date;
    confirmedAt?: Date;
    confirmedBy?: string;
    /** ผลตรวจสลิปอัตโนมัติ (Slip2Go) */
    slipCheck?: SlipCheck;
  };
  status: OrderStatus;
  expiresAt?: Date; // เฉพาะตอนรอชำระเงิน
  shipping?: { carrier: string; trackingNo: string; shippedAt: Date };
  history: OrderHistory[];
  createdAt: Date;
  updatedAt: Date;
};

export type SettingsDoc = {
  _id: "store";
  storeOpen: boolean; // สวิตช์เปิด/ปิดร้านด้วยมือ
  closedMessage: string;
  schedule: { enabled: boolean; days: DaySchedule[] }; // index 0 = อาทิตย์ (เวลาไทย)
  shippingFee: number;
  freeShippingMin: number;
  paymentTimeoutMin: number;
  lowStockDefault: number;
  payment: {
    promptpay: { enabled: boolean; id: string; name: string };
    bank: { enabled: boolean; bankName: string; accountName: string; accountNo: string };
    cod: { enabled: boolean; feeMode: "percent" | "fixed"; feePercent: number; feeFixed: number; note: string; tierEnabled: boolean; tierThreshold: number; tierMode: "percent" | "fixed"; tierPercent: number; tierFixed: number };
  };
  sender: { name: string; phone: string; address: string }; // ผู้ส่งบนใบปะหน้า
  sizeChart: SizeChart;
  faq: FaqItem[];
  storefront: StorefrontSettings;
  apiKey?: { hash: string; preview: string; createdAt: Date };
  updatedAt: Date;
};

export type UserDoc = {
  _id: string;
  username: string;
  name: string;
  role: "owner" | "staff";
  passwordHash: string;
  createdAt: Date;
};

export type SessionDoc = { _id: string; userId: string; expiresAt: Date; createdAt: Date };

export type CounterDoc = { _id: string; seq: number };

/* ── แชทลูกค้า (กล่องแชทรวม) ───────────────────────────────── */
export type ChatChannel = "line" | "messenger" | "instagram";

export type ChatConversationDoc = {
  _id: string; // line-{userId} | fb-{PSID} | ig-{IGSID}
  channel: ChatChannel;
  externalId: string; // LINE userId / Messenger PSID / Instagram IGSID
  name: string;
  pictureUrl?: string;
  profileAt?: Date; // ดึงโปรไฟล์ล่าสุดเมื่อไร
  blocked: boolean; // ลูกค้าบล็อก/เลิกเป็นเพื่อน — ส่งข้อความไม่ได้
  unread: number;
  lastMessage?: { text: string; direction: "in" | "out"; at: Date; sentBy?: string };
  lastInboundAt?: Date;
  /** open = รอดำเนินการ, done = ปิดเคสแล้ว (ลูกค้าทักใหม่ → เปิดอัตโนมัติ) */
  status?: "open" | "done";
  closedAt?: Date;
  closedBy?: string;
  /** ข้อมูลที่แอดมินกรอกเอง */
  contact?: { phone?: string; note?: string };
  labels?: string[];
  /** reply token ล่าสุดของ LINE — ตอบด้วย token นี้ไม่เสียโควตา (ใช้ได้ครั้งเดียว อายุสั้น) */
  replyToken?: { token: string; at: Date };
  createdAt: Date;
  updatedAt: Date;
};

export type ChatMessageType = "text" | "image" | "video" | "audio" | "file" | "sticker" | "location" | "event";

export type ChatMessageDoc = {
  conversationId: string;
  direction: "in" | "out";
  type: ChatMessageType;
  text?: string;
  /** id ข้อความฝั่ง LINE (ดึงรูป/ไฟล์) หรือ mid ของ Meta */
  externalId?: string;
  mediaUrl?: string; // กรณีไฟล์อยู่นอก LINE (contentProvider.type = external)
  fileName?: string;
  sticker?: { packageId: string; stickerId: string };
  location?: { title?: string; address?: string; latitude: number; longitude: number };
  webhookEventId?: string; // กันบันทึกซ้ำเมื่อ LINE ส่ง webhook ซ้ำ
  sentBy?: string; // ชื่อแอดมินที่ตอบ
  via?: "reply" | "push" | "response" | "human_agent" | "external";
  at: Date;
};

/* ── การเชื่อมต่อภายนอก (LINE / Meta) — ตั้งจากหลังบ้าน ───────── */
export type IntegrationProvider = "line" | "meta" | "slip2go";

export type IntegrationDoc = {
  _id: IntegrationProvider;
  /** ค่าที่ไม่ลับ (เช่น Page ID) */
  values: Record<string, string>;
  /** ค่าลับ — เข้ารหัส AES-256-GCM ด้วย key จาก SESSION_SECRET, preview = 4 ตัวท้าย */
  secrets: Record<string, { enc: string; preview: string }>;
  updatedAt: Date;
  updatedBy?: string;
};
