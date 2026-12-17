import { Hono } from "hono";
import { cols } from "../../db";
import { parse, z } from "../../validate";
import { type AdminEnv, newApiKey, requireOwner } from "../../services/auth";
import { getSettings, storeStatus } from "../../services/settings";
import { isLineConfigured, pushLine } from "../../services/line";
import { isR2Configured } from "../../services/storage";
import { revalidateSettings } from "../../revalidate";
import type { SettingsDoc } from "../../types";

export const settingsRoutes = new Hono<AdminEnv>();

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "เวลาต้องอยู่ในรูปแบบ HH:MM");

const settingsSchema = z.object({
  closedMessage: z.string().trim().max(300),
  schedule: z.object({
    enabled: z.boolean(),
    days: z.array(z.object({ closed: z.boolean(), open: time, close: time })).length(7),
  }),
  shippingFee: z.number().int().min(0).max(10_000),
  freeShippingMin: z.number().int().min(0).max(1_000_000),
  paymentTimeoutMin: z.number().int().min(5, "อย่างน้อย 5 นาที").max(7 * 24 * 60),
  lowStockDefault: z.number().int().min(0).max(10_000),
  payment: z.object({
    promptpay: z.object({ enabled: z.boolean(), id: z.string().trim().max(20).regex(/^[\d-]*$/, "พร้อมเพย์ต้องเป็นตัวเลข (เบอร์โทร/เลขบัตร)"), name: z.string().trim().max(100) }),
    bank: z.object({ enabled: z.boolean(), bankName: z.string().trim().max(60), accountName: z.string().trim().max(100), accountNo: z.string().trim().max(30) }),
  }),
  sender: z.object({ name: z.string().trim().max(100), phone: z.string().trim().max(30), address: z.string().trim().max(400) }),
  sizeChart: z.object({
    columns: z.array(z.string().max(40)).min(1).max(8),
    rows: z.array(z.array(z.string().max(40))).max(30),
    note: z.string().max(500).optional(),
  }),
  faq: z.array(z.object({ q: z.string().trim().min(1).max(200), a: z.string().trim().min(1).max(2000) })).max(40),
});

function toAdminSettings(s: SettingsDoc) {
  const { apiKey, ...rest } = s;
  return {
    ...rest,
    apiKey: apiKey && { preview: apiKey.preview, createdAt: apiKey.createdAt.toISOString() },
    status: storeStatus(s),
    integrations: { r2: isR2Configured(), line: isLineConfigured() },
  };
}

settingsRoutes.get("/", async (c) => c.json({ settings: toAdminSettings(await getSettings(true)) }));

settingsRoutes.put("/", requireOwner, async (c) => {
  const body = parse(settingsSchema, await c.req.json());
  const { settings } = await cols();
  await settings.updateOne({ _id: "store" }, { $set: { ...body, updatedAt: new Date() } }, { upsert: true });
  revalidateSettings();
  return c.json({ settings: toAdminSettings(await getSettings(true)) });
});

/** สวิตช์เปิด/ปิดร้านด่วน (พนักงานกดได้) */
settingsRoutes.post("/store-open", async (c) => {
  const { open } = parse(z.object({ open: z.boolean() }), await c.req.json());
  const { settings } = await cols();
  await settings.updateOne({ _id: "store" }, { $set: { storeOpen: open, updatedAt: new Date() } }, { upsert: true });
  revalidateSettings();
  return c.json({ settings: toAdminSettings(await getSettings(true)) });
});

settingsRoutes.post("/api-key", requireOwner, async (c) => {
  const { key, hash, preview } = newApiKey();
  const { settings } = await cols();
  await settings.updateOne({ _id: "store" }, { $set: { apiKey: { hash, preview, createdAt: new Date() } } });
  revalidateSettings();
  return c.json({ key }); // แสดงครั้งเดียว
});

settingsRoutes.delete("/api-key", requireOwner, async (c) => {
  const { settings } = await cols();
  await settings.updateOne({ _id: "store" }, { $unset: { apiKey: "" } });
  revalidateSettings();
  return c.json({ ok: true });
});

settingsRoutes.post("/line-test", async (c) => {
  const res = await pushLine(`✅ ทดสอบการแจ้งเตือนจากหลังบ้าน GT Kids (${c.get("user").name})`);
  return c.json(res, res.ok ? 200 : 400);
});
