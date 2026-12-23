// Shared (client-safe) types for storefront, admin UI and API responses.

export type Category = { slug: string; name: string; image: string; sort: number };

export type Badge = "ขายดี" | "แนะนำ" | "ใหม่";

export type VariantInfo = {
  sku: string;
  color: string;
  pattern?: string;
  size: string;
  price: number;
  compareAt?: number;
};

/** สินค้าแบบย่อสำหรับการ์ด/รายการ */
export type ProductSummary = {
  slug: string;
  name: string;
  category: string;
  image: string;
  price: number;
  compareAt?: number;
  badge?: Badge;
  bestSeller: boolean;
  colors: string[];
  sizes: string[];
};

export type ProductDetail = ProductSummary & {
  description: string;
  images: string[];
  variants: VariantInfo[];
};

export type PaymentMethod = "promptpay" | "bank" | "cod";

export type OrderStatus =
  | "pending_payment" // รอชำระเงิน (สต็อกถูกจองแล้ว)
  | "payment_review" // แนบสลิปแล้ว รอตรวจสอบ
  | "paid" // ยืนยันการชำระเงินแล้ว
  | "packing" // กำลังแพ็คสินค้า
  | "shipped" // จัดส่งแล้ว
  | "delivered" // ได้รับสินค้าแล้ว
  | "cancelled"
  | "expired"; // ไม่ชำระภายในเวลา — คืนสต็อกแล้ว

export const orderStatusLabel: Record<OrderStatus, string> = {
  pending_payment: "รอชำระเงิน",
  payment_review: "รอตรวจสอบการชำระเงิน",
  paid: "ชำระเงินแล้ว",
  packing: "กำลังแพ็คสินค้า",
  shipped: "จัดส่งแล้ว",
  delivered: "ได้รับสินค้าแล้ว",
  cancelled: "ยกเลิก",
  expired: "หมดเวลาชำระเงิน",
};

/** ข้อความสถานะ — ออเดอร์เก็บเงินปลายทางที่ "paid" คือยืนยันแล้ว ยังไม่ได้รับเงิน */
export function orderStatusText(status: OrderStatus, method?: PaymentMethod) {
  return method === "cod" && status === "paid" ? "ยืนยันออเดอร์ (เก็บปลายทาง)" : orderStatusLabel[status];
}

export const orderStatusColor: Record<OrderStatus, "amber" | "blue" | "green" | "gray" | "red" | "indigo"> = {
  pending_payment: "amber",
  payment_review: "blue",
  paid: "green",
  packing: "indigo",
  shipped: "indigo",
  delivered: "green",
  cancelled: "gray",
  expired: "red",
};

export type ContactChannel = { type: "line" | "facebook" | "phone" | "other"; value: string };

export type ShippingAddress = {
  line1: string;
  subdistrict: string;
  district: string;
  province: string;
  postcode: string;
};

export type OrderItem = {
  sku: string;
  productSlug: string;
  name: string;
  color: string;
  pattern?: string;
  size: string;
  price: number;
  qty: number;
  image: string;
};

export type SizeChart = { columns: string[]; rows: string[][]; note?: string };
export type FaqItem = { q: string; a: string };

export type DaySchedule = { closed: boolean; open: string; close: string };

/** ส่วนของการตั้งค่าที่เปิดให้หน้าร้านเห็น */
export type SocialSetting = { handle: string; href: string };

/** ข้อความ/รูป/ช่องทางติดต่อบนหน้าร้าน — แก้ได้ที่หลังบ้าน "ปรับแต่งหน้าร้าน" */
export type StorefrontSettings = {
  hero: { eyebrow: string; title: string; subtitle: string; buttonText: string; buttonHref: string; image: string };
  announcement: { enabled: boolean; text: string; href: string };
  promo: { enabled: boolean; text: string };
  socials: { line: SocialSetting; facebook: SocialSetting; tiktok: SocialSetting };
};

export type PublicSettings = {
  storeOpen: boolean;
  closedMessage: string;
  shippingFee: number;
  freeShippingMin: number;
  paymentTimeoutMin: number;
  payment: {
    promptpay: { enabled: boolean };
    bank: { enabled: boolean; bankName: string; accountName: string; accountNo: string };
    cod: { enabled: boolean; feeMode: "percent" | "fixed"; feePercent: number; feeFixed: number; note: string; tierEnabled: boolean; tierThreshold: number; tierMode: "percent" | "fixed"; tierPercent: number; tierFixed: number };
  };
  sizeChart: SizeChart;
  faq: FaqItem[];
  storefront: StorefrontSettings;
};
