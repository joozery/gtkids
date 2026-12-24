import type { DaySchedule, FaqItem, SizeChart, StorefrontSettings } from "@/lib/types";

export type AdminSettings = {
  storeOpen: boolean;
  closedMessage: string;
  schedule: { enabled: boolean; days: DaySchedule[] };
  shippingFee: number;
  freeShippingMin: number;
  paymentTimeoutMin: number;
  lowStockDefault: number;
  payment: {
    promptpay: { enabled: boolean; id: string; name: string };
    bank: { enabled: boolean; bankName: string; accountName: string; accountNo: string };
    cod: { enabled: boolean; feeMode: "percent" | "fixed"; feePercent: number; feeFixed: number; note: string; tiers: { from: number; mode: "percent" | "fixed"; percent: number; fixed: number }[] };
  };
  sender: { name: string; phone: string; address: string };
  sizeChart: SizeChart;
  faq: FaqItem[];
  storefront: StorefrontSettings;
  affiliate: { enabled: boolean; applyOpen: boolean; mode: "percent" | "fixed"; percent: number; fixed: number; windowDays: number };
  live: { enabled: boolean; affiliateAllowed: boolean; playbackBase: string; ingestUrl: string; whipBase: string };
  apiKey?: { preview: string; createdAt: string };
  status: { open: boolean; message: string };
};

/** ฟิลด์ของแต่ละหมวด — ตรงกับ PATCH /api/admin/settings/:section */
export const SECTION_KEYS = {
  store: ["closedMessage", "schedule"],
  orders: ["shippingFee", "freeShippingMin", "paymentTimeoutMin", "lowStockDefault", "sender"],
  payment: ["payment"],
  sizes: ["sizeChart"],
  faq: ["faq"],
  storefront: ["storefront"],
  affiliate: ["affiliate"],
  live: ["live"],
} as const satisfies Record<string, readonly (keyof AdminSettings)[]>;

export type SettingsSection = keyof typeof SECTION_KEYS;
export type SectionValue<S extends SettingsSection> = Pick<AdminSettings, (typeof SECTION_KEYS)[S][number]>;
