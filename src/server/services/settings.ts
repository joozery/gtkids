import "server-only";
import { cols } from "../db";
import type { SettingsDoc } from "../types";
import type { PublicSettings, StorefrontSettings } from "@/lib/types";
import { bangkokParts } from "./time";
import { socials as defaultSocials } from "@/lib/site";

const soc = (id: "line" | "facebook" | "tiktok") => {
  const s = defaultSocials.find((x) => x.id === id);
  return { handle: s?.handle ?? "", href: s?.href ?? "" };
};

/** ค่าเริ่มต้น = หน้าตาเดิมของร้าน (ยังไม่เคยแก้ที่หลังบ้านก็แสดงเหมือนเดิม) */
export const defaultStorefront: StorefrontSettings = {
  hero: {
    eyebrow: "GT KIDS",
    title: "เสื้อผ้าเด็ก\nใส่สนุกทุกวัน",
    subtitle: "ผ้านุ่ม ใส่สบาย พร้อมลุยทุกการเล่น",
    buttonText: "เลือกซื้อสินค้า",
    buttonHref: "/products",
    image: "",
  },
  announcement: { enabled: true, text: "มั่นใจได้ สินค้าคุณภาพ", href: "" },
  promo: { enabled: true, text: "" },
  socials: { line: soc("line"), facebook: soc("facebook"), tiktok: soc("tiktok") },
};

export const defaultSettings: Omit<SettingsDoc, "updatedAt"> = {
  _id: "store",
  storeOpen: true,
  closedMessage: "ขณะนี้ร้านปิดรับคำสั่งซื้อชั่วคราว ขออภัยในความไม่สะดวกค่ะ",
  schedule: {
    enabled: false,
    days: Array.from({ length: 7 }, () => ({ closed: false, open: "09:00", close: "21:00" })),
  },
  shippingFee: 50,
  freeShippingMin: 699,
  paymentTimeoutMin: 60,
  lowStockDefault: 5,
  payment: {
    promptpay: { enabled: true, id: "", name: "" },
    bank: { enabled: true, bankName: "", accountName: "", accountNo: "" },
    cod: { enabled: false, feeMode: "percent", feePercent: 3, feeFixed: 30, tiers: [], note: "ชำระเงินสดกับพนักงานขนส่งเมื่อได้รับสินค้า" },
  },
  sender: { name: "GT Kids", phone: "", address: "" },
  // ตารางเทียบไซส์ตามส่วนสูง/อายุโดยประมาณ — แก้ได้ในหลังบ้าน
  sizeChart: {
    columns: ["ไซส์", "ส่วนสูง (ซม.)", "อายุโดยประมาณ", "น้ำหนัก (กก.)"],
    rows: [
      ["90", "80–90", "1–2 ปี", "10–13"],
      ["100", "90–100", "2–3 ปี", "13–16"],
      ["110", "100–110", "3–4 ปี", "16–19"],
      ["120", "110–120", "5–6 ปี", "19–23"],
      ["130", "120–130", "7–8 ปี", "23–28"],
      ["140", "130–140", "9–10 ปี", "28–33"],
    ],
    note: "แนะนำให้วัดส่วนสูงของน้องแล้วเลือกไซส์ที่ใกล้เคียง หากอยู่ระหว่างไซส์ แนะนำให้เลือกไซส์ที่ใหญ่ขึ้น",
  },
  storefront: defaultStorefront,
  affiliate: { enabled: false, applyOpen: true, mode: "percent", percent: 5, fixed: 0, windowDays: 7 },
  live: { enabled: false, affiliateAllowed: true, playbackBase: "", ingestUrl: "", whipBase: "" },
  faq: [
    { q: "สั่งซื้ออย่างไร?", a: "เลือกสินค้า สี และไซส์ที่ต้องการ กดเพิ่มลงตะกร้า แล้วกรอกที่อยู่จัดส่งและเลือกวิธีชำระเงินในหน้าสั่งซื้อ" },
    { q: "ชำระเงินได้ช่องทางไหนบ้าง?", a: "ชำระผ่านพร้อมเพย์ (สแกน QR) หรือโอนเข้าบัญชีธนาคาร แล้วแนบสลิปในหน้าคำสั่งซื้อ" },
    { q: "ต้องชำระเงินภายในเวลาเท่าไร?", a: "ระบบจะจองสินค้าไว้ให้ตามเวลาที่แสดงในหน้าคำสั่งซื้อ หากไม่ชำระภายในเวลา คำสั่งซื้อจะถูกยกเลิกอัตโนมัติ" },
    { q: "จะเช็คสถานะพัสดุได้อย่างไร?", a: "ไปที่เมนู “ติดตามพัสดุ” แล้วกรอกเลขคำสั่งซื้อและเบอร์โทรที่ใช้สั่งซื้อ" },
    { q: "เปลี่ยนไซส์ได้ไหม?", a: "เปลี่ยนสินค้าได้ภายใน 7 วันหลังได้รับสินค้า โดยสินค้าต้องอยู่ในสภาพเดิม ติดต่อร้านผ่านช่องทางที่ระบุไว้" },
  ],
};

let cache: { at: number; value: SettingsDoc } | undefined;

/** อ่านการตั้งค่า (cache ใน process 5 วินาที เพราะเรียกบ่อยมาก) */
export async function getSettings(fresh = false): Promise<SettingsDoc> {
  if (!fresh && cache && Date.now() - cache.at < 5_000) return cache.value;
  const { settings } = await cols();
  const doc = await settings.findOne({ _id: "store" });
  const value = { ...defaultSettings, updatedAt: new Date(0), ...doc } as SettingsDoc;
  value.payment = { ...defaultSettings.payment, ...doc?.payment, cod: { ...defaultSettings.payment.cod, ...doc?.payment?.cod } };
  value.storefront = { ...defaultStorefront, ...doc?.storefront };
  value.affiliate = { ...defaultSettings.affiliate, ...doc?.affiliate };
  value.live = { ...defaultSettings.live, ...doc?.live };
  cache = { at: Date.now(), value };
  return value;
}

export function invalidateSettingsCache() {
  cache = undefined;
}

/** ร้านเปิดอยู่ไหม — ต้องเปิดสวิตช์ และ (ถ้าเปิดใช้ตารางเวลา) อยู่ในช่วงเวลาทำการ */
export function storeStatus(s: SettingsDoc, now = new Date()) {
  if (!s.storeOpen) return { open: false, message: s.closedMessage };
  if (s.schedule.enabled) {
    const { weekday, hhmm } = bangkokParts(now);
    const day = s.schedule.days[weekday];
    if (!day || day.closed || hhmm < day.open || hhmm >= day.close) {
      const hours = day && !day.closed ? ` (เปิดรับคำสั่งซื้อ ${day.open}–${day.close} น.)` : "";
      return { open: false, message: `${s.closedMessage}${hours}` };
    }
  }
  return { open: true, message: "" };
}

export function toPublicSettings(s: SettingsDoc): PublicSettings {
  const { bank } = s.payment;
  return {
    storeOpen: storeStatus(s).open,
    closedMessage: storeStatus(s).message,
    shippingFee: s.shippingFee,
    freeShippingMin: s.freeShippingMin,
    paymentTimeoutMin: s.paymentTimeoutMin,
    payment: {
      promptpay: { enabled: s.payment.promptpay.enabled && Boolean(s.payment.promptpay.id) },
      bank: { enabled: bank.enabled && Boolean(bank.accountNo), bankName: bank.bankName, accountName: bank.accountName, accountNo: bank.accountNo },
      cod: { ...s.payment.cod },
    },
    sizeChart: s.sizeChart,
    faq: s.faq,
    storefront: s.storefront,
  };
}

export function shippingFeeFor(subtotal: number, s: Pick<SettingsDoc, "shippingFee" | "freeShippingMin">) {
  return subtotal >= s.freeShippingMin ? 0 : s.shippingFee;
}
