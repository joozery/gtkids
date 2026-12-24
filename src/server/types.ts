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
  /** นายหน้าที่พาลูกค้ามา — เก็บอัตราคอม ณ ตอนสั่งซื้อไว้ (แก้อัตราภายหลังไม่กระทบออเดอร์เก่า) */
  /** ลูกค้าที่ล็อกอินตอนสั่งซื้อ (ไม่มี = สั่งแบบไม่ล็อกอิน) */
  customerId?: string;
  affiliate?: {
    id: string;
    code: string;
    name: string;
    mode: "percent" | "fixed";
    percent: number;
    fixed: number;
    commission: number;
    paidAt?: Date;
    payoutId?: string;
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
    cod: { enabled: boolean; feeMode: "percent" | "fixed"; feePercent: number; feeFixed: number; note: string; tiers: { from: number; mode: "percent" | "fixed"; percent: number; fixed: number }[] };
  };
  sender: { name: string; phone: string; address: string }; // ผู้ส่งบนใบปะหน้า
  sizeChart: SizeChart;
  faq: FaqItem[];
  storefront: StorefrontSettings;
  affiliate: { enabled: boolean; applyOpen: boolean; mode: "percent" | "fixed"; percent: number; fixed: number; windowDays: number };
  live: { enabled: boolean; affiliateAllowed: boolean; playbackBase: string; ingestUrl: string; whipBase: string };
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

/** นายหน้า — แยกจากผู้ใช้หลังบ้านโดยสิ้นเชิง (คนละ collection/คุกกี้) */
export type AffiliateDoc = {
  _id: string;
  name: string;
  code: string; // ใช้ใน ?ref=CODE (ไม่ซ้ำ)
  status: "invited" | "active" | "suspended";
  username?: string; // ตั้งตอนรับคำเชิญ
  passwordHash?: string;
  inviteHash?: string;
  inviteExpiresAt?: Date;
  /** อัตราคอมเฉพาะคนนี้ (ไม่มี = ใช้ค่าเริ่มต้นของร้าน) */
  rate?: { mode: "percent" | "fixed"; percent: number; fixed: number };
  payout?: { method: "promptpay" | "bank"; bankName: string; accountName: string; accountNo: string };
  note?: string;
  /** บัญชี LINE/Google ที่ผูกไว้สำหรับล็อกอิน (identityKeys = "provider:sub" ไว้ทำ unique index) */
  identities?: OAuthIdentity[];
  identityKeys?: string[];
  createdAt: Date;
  acceptedAt?: Date;
};

export type OAuthProvider = "line" | "google";
export type OAuthIdentity = { provider: OAuthProvider; sub: string; name?: string; email?: string; picture?: string; linkedAt: Date };

/** ลูกค้าที่ล็อกอินด้วย LINE/Google — ใช้เติมที่อยู่อัตโนมัติและดูประวัติออเดอร์ */
export type CustomerDoc = {
  _id: string;
  name: string;
  email?: string; // เก็บเฉพาะอีเมลที่ผู้ให้บริการยืนยันแล้ว
  picture?: string;
  identities: OAuthIdentity[];
  identityKeys: string[];
  profile?: { name: string; phone: string; address: ShippingAddress };
  /** ใบสมัครเป็นนายหน้า (ส่งจากหน้าบัญชีของฉัน — ร้านอนุมัติ/ปฏิเสธในหลังบ้าน) */
  affiliateApplication?: {
    status: "pending" | "approved" | "rejected";
    name: string;
    phone: string;
    channel: string;
    note: string;
    submittedAt: Date;
    decidedAt?: Date;
    decisionNote?: string;
    affiliateId?: string;
  };
  createdAt: Date;
  lastLoginAt: Date;
};

export type OAuthStateDoc = {
  _id: string; // state
  provider: OAuthProvider;
  intent: "customer" | "affiliate-login" | "affiliate-link" | "affiliate-join";
  nonce: string;
  next?: string;
  inviteToken?: string;
  affiliateId?: string;
  expiresAt: Date;
};

export type AffiliatePayoutDoc = {
  _id: string;
  affiliateId: string;
  amount: number;
  orders: string[];
  note?: string;
  by: string;
  at: Date;
};

/** ห้องไลฟ์ขายของ — เจ้าของคือแอดมิน (ร้าน) หรือนายหน้า (ลิงก์/ค่าคอมของเขาผูกกับห้องนี้) */
export type LiveDoc = {
  _id: string;
  title: string;
  description: string;
  ownerType: "admin" | "affiliate";
  affiliateId?: string;
  /** รหัสนายหน้า ณ ตอนสร้างห้อง — ผู้ชมที่เข้าห้องจะถูกนับให้นายหน้าคนนี้ */
  refCode?: string;
  hostName: string;
  status: "idle" | "live" | "ended";
  streamKey: string;
  /** ลิงก์ไลฟ์ภายนอก (YouTube / Facebook / .m3u8) — ว่าง = ใช้ media server ของร้าน */
  sourceUrl: string;
  /** ตะกร้าที่ปักไว้ให้ผู้ชม */
  basket: { sku: string; qty: number }[];
  featuredSku?: string;
  createdAt: Date;
  updatedAt: Date;
  startedAt?: Date;
  endedAt?: Date;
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
