import "server-only";
import { z } from "../validate";

/**
 * การตั้งค่าร้านแบ่งเป็นหมวด — หน้าหลังบ้านแต่ละหน้าบันทึกเฉพาะหมวดของตัวเอง
 * (PATCH /api/admin/settings/:section) ลดขนาดข้อมูลที่ส่ง และไม่ทับค่าหมวดอื่นที่คนอื่นเพิ่งแก้
 */
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "เวลาต้องอยู่ในรูปแบบ HH:MM");
const money = (max: number) => z.number().int("ต้องเป็นจำนวนเต็ม").min(0, "ต้องไม่ติดลบ").max(max);

export const sectionSchemas = {
  store: z.object({
    closedMessage: z.string().trim().max(300),
    schedule: z.object({
      enabled: z.boolean(),
      days: z
        .array(z.object({ closed: z.boolean(), open: time, close: time }))
        .length(7)
        .refine((days) => days.every((d) => d.closed || d.open < d.close), "เวลาปิดต้องหลังเวลาเปิด"),
    }),
  }),
  orders: z.object({
    shippingFee: money(10_000),
    freeShippingMin: money(1_000_000),
    paymentTimeoutMin: z.number().int().min(5, "เวลาชำระเงินอย่างน้อย 5 นาที").max(7 * 24 * 60),
    lowStockDefault: money(10_000),
    sender: z.object({ name: z.string().trim().max(100), phone: z.string().trim().max(30), address: z.string().trim().max(400) }),
  }),
  payment: z.object({
    payment: z
      .object({
        promptpay: z.object({
          enabled: z.boolean(),
          id: z.string().trim().max(20).regex(/^[\d-]*$/, "พร้อมเพย์ต้องเป็นตัวเลข (เบอร์โทร/เลขบัตร)"),
          name: z.string().trim().max(100),
        }),
        bank: z.object({
          enabled: z.boolean(),
          bankName: z.string().trim().max(60),
          accountName: z.string().trim().max(100),
          accountNo: z.string().trim().max(30),
        }),
      })
      .refine((p) => !p.promptpay.enabled || p.promptpay.id.replace(/\D/g, "").length >= 10, "กรอกเบอร์หรือเลขบัตรพร้อมเพย์ให้ครบ")
      .refine((p) => !p.bank.enabled || p.bank.accountNo.trim().length > 0, "กรอกเลขบัญชีธนาคาร"),
  }),
  sizes: z.object({
    sizeChart: z
      .object({
        columns: z.array(z.string().trim().max(40)).min(1).max(8),
        rows: z.array(z.array(z.string().trim().max(40))).max(30),
        note: z.string().trim().max(500).optional(),
      })
      .refine((c) => c.rows.every((r) => r.length === c.columns.length), "จำนวนช่องในแต่ละแถวต้องเท่ากับจำนวนคอลัมน์"),
  }),
  faq: z.object({
    faq: z.array(z.object({ q: z.string().trim().min(1, "กรอกคำถาม").max(200), a: z.string().trim().min(1, "กรอกคำตอบ").max(2000) })).max(40),
  }),
};

export type SettingsSection = keyof typeof sectionSchemas;
export const isSection = (s: string): s is SettingsSection => s in sectionSchemas;
