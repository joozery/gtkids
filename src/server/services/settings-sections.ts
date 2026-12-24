import "server-only";
import { z } from "../validate";

/**
 * การตั้งค่าร้านแบ่งเป็นหมวด — หน้าหลังบ้านแต่ละหน้าบันทึกเฉพาะหมวดของตัวเอง
 * (PATCH /api/admin/settings/:section) ลดขนาดข้อมูลที่ส่ง และไม่ทับค่าหมวดอื่นที่คนอื่นเพิ่งแก้
 */
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "เวลาต้องอยู่ในรูปแบบ HH:MM");
const money = (max: number) => z.number().int("ต้องเป็นจำนวนเต็ม").min(0, "ต้องไม่ติดลบ").max(max);

const link = z
  .string()
  .trim()
  .max(300)
  .refine((v) => v === "" || /^(https?:\/\/|\/|tel:|mailto:)/i.test(v), "ลิงก์ต้องขึ้นต้นด้วย https:// หรือ / (เว้นว่างได้)");
const social = z.object({ handle: z.string().trim().max(60), href: link });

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
        cod: z.object({
          enabled: z.boolean(),
          feeMode: z.enum(["percent", "fixed"]),
          feeFixed: z.number().int("ต้องเป็นจำนวนเต็ม").min(0, "ค่าธรรมเนียมต้องไม่ติดลบ").max(10_000, "ค่าธรรมเนียมสูงสุด 10,000 บาท"),
          feePercent: z.number().min(0, "ค่าธรรมเนียมต้องไม่ติดลบ").max(50, "ค่าธรรมเนียมสูงสุด 50%"),
          note: z.string().trim().max(200),
          tiers: z
            .array(
              z.object({
                from: z.number().int("ต้องเป็นจำนวนเต็ม").min(1, "ยอดเกณฑ์ต้องมากกว่า 0").max(1_000_000, "ยอดเกณฑ์สูงสุด 1,000,000 บาท"),
                mode: z.enum(["percent", "fixed"]),
                percent: z.number().min(0, "ค่าธรรมเนียมต้องไม่ติดลบ").max(50, "ค่าธรรมเนียมสูงสุด 50%"),
                fixed: z.number().int("ต้องเป็นจำนวนเต็ม").min(0, "ค่าธรรมเนียมต้องไม่ติดลบ").max(10_000, "ค่าธรรมเนียมสูงสุด 10,000 บาท"),
              }),
            )
            .max(10, "ตั้งได้สูงสุด 10 ช่วง")
            .refine((t) => new Set(t.map((x) => x.from)).size === t.length, "ยอดเกณฑ์ของแต่ละช่วงต้องไม่ซ้ำกัน"),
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
  affiliate: z.object({
    affiliate: z.object({
      enabled: z.boolean(),
      applyOpen: z.boolean(),
      mode: z.enum(["percent", "fixed"]),
      percent: z.number().min(0, "ต้องไม่ติดลบ").max(50, "คอมสูงสุด 50%"),
      fixed: z.number().int("ต้องเป็นจำนวนเต็ม").min(0, "ต้องไม่ติดลบ").max(10_000, "สูงสุด 10,000 บาท"),
      windowDays: z.number().int("ต้องเป็นจำนวนเต็ม").min(1, "อย่างน้อย 1 วัน").max(90, "สูงสุด 90 วัน"),
    }),
  }),
  live: z.object({
    live: z.object({
      enabled: z.boolean(),
      affiliateAllowed: z.boolean(),
      playbackBase: z.string().trim().max(300).refine((v) => v === "" || /^https:\/\/[^\s]+$/.test(v), "ต้องขึ้นต้นด้วย https://"),
      whipBase: z.string().trim().max(300).refine((v) => v === "" || /^https:\/\/[^\s]+$/.test(v), "ต้องขึ้นต้นด้วย https://"),
      ingestUrl: z.string().trim().max(300).refine((v) => v === "" || /^(rtmps?|srt|https):\/\/[^\s]+$/.test(v), "ต้องขึ้นต้นด้วย rtmp:// หรือ https://"),
    }),
  }),
  storefront: z.object({
    storefront: z.object({
      hero: z.object({
        eyebrow: z.string().trim().max(40),
        title: z.string().trim().min(1, "กรอกหัวข้อแบนเนอร์").max(80),
        subtitle: z.string().trim().max(160),
        buttonText: z.string().trim().max(40),
        buttonHref: link,
        image: z.string().trim().max(500),
      }),
      announcement: z.object({ enabled: z.boolean(), text: z.string().trim().max(120), href: link }),
      promo: z.object({ enabled: z.boolean(), text: z.string().trim().max(160) }),
      socials: z.object({ line: social, facebook: social, tiktok: social }),
    }),
  }),
  faq: z.object({
    faq: z.array(z.object({ q: z.string().trim().min(1, "กรอกคำถาม").max(200), a: z.string().trim().min(1, "กรอกคำตอบ").max(2000) })).max(40),
  }),
};

export type SettingsSection = keyof typeof sectionSchemas;
export const isSection = (s: string): s is SettingsSection => s in sectionSchemas;
