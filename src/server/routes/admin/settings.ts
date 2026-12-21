import { Hono } from "hono";
import { cols } from "../../db";
import { notFound } from "../../errors";
import { parse, z } from "../../validate";
import { type AdminEnv, newApiKey, requireOwner } from "../../services/auth";
import { getSettings, storeStatus } from "../../services/settings";
import { isSection, sectionSchemas } from "../../services/settings-sections";
import { revalidateSettings } from "../../revalidate";
import type { SettingsDoc } from "../../types";

export const settingsRoutes = new Hono<AdminEnv>();

function toAdminSettings(s: SettingsDoc) {
  const { apiKey, ...rest } = s;
  return {
    ...rest,
    apiKey: apiKey && { preview: apiKey.preview, createdAt: apiKey.createdAt.toISOString() },
    status: storeStatus(s),
  };
}

const toStatus = (s: SettingsDoc) => ({ storeOpen: s.storeOpen, status: storeStatus(s) });

async function updateStore(patch: Partial<SettingsDoc>) {
  const { settings } = await cols();
  await settings.updateOne({ _id: "store" }, { $set: { ...patch, updatedAt: new Date() } }, { upsert: true });
  revalidateSettings();
  return getSettings(true);
}

/** ทุกหมวด (หน้าตั้งค่า) */
settingsRoutes.get("/", async (c) => c.json({ settings: toAdminSettings(await getSettings(true)) }));

/** แบบเบา — แถบเมนูหลังบ้านเรียกทุกหน้า */
settingsRoutes.get("/status", async (c) => c.json(toStatus(await getSettings())));

/** สวิตช์เปิด/ปิดร้านด่วน (พนักงานกดได้) */
settingsRoutes.post("/store-open", async (c) => {
  const { open } = parse(z.object({ open: z.boolean() }), await c.req.json());
  return c.json(toStatus(await updateStore({ storeOpen: open })));
});

settingsRoutes.post("/api-key", requireOwner, async (c) => {
  const { key, hash, preview } = newApiKey();
  const s = await updateStore({ apiKey: { hash, preview, createdAt: new Date() } });
  return c.json({ key, settings: toAdminSettings(s) }); // key แสดงครั้งเดียว
});

settingsRoutes.delete("/api-key", requireOwner, async (c) => {
  const { settings } = await cols();
  await settings.updateOne({ _id: "store" }, { $unset: { apiKey: "" } });
  revalidateSettings();
  return c.json({ settings: toAdminSettings(await getSettings(true)) });
});

/** บันทึกทีละหมวด: store | orders | payment | sizes | faq */
settingsRoutes.patch("/:section", requireOwner, async (c) => {
  const section = c.req.param("section");
  if (!isSection(section)) throw notFound("หมวดการตั้งค่า");
  const body = parse(sectionSchemas[section], await c.req.json());
  return c.json({ settings: toAdminSettings(await updateStore(body)) });
});
