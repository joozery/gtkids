import type { DaySchedule, FaqItem, SizeChart } from "@/lib/types";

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
  };
  sender: { name: string; phone: string; address: string };
  sizeChart: SizeChart;
  faq: FaqItem[];
  apiKey?: { preview: string; createdAt: string };
  status: { open: boolean; message: string };
  integrations: { r2: boolean; line: boolean };
};
