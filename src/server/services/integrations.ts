import "server-only";
import { randomBytes } from "node:crypto";
import { cols } from "../db";
import { badRequest } from "../errors";
import type { IntegrationProvider } from "../types";
import { decryptSecret, encryptSecret } from "./secrets";

/**
 * ค่าการเชื่อมต่อตั้งจากหลังบ้าน (เก็บใน MongoDB) — ถ้าไม่ได้ตั้ง ใช้ค่าจาก .env แทน
 */
type FieldDef = { secret: boolean; env?: string; max: number };

export const FIELDS = {
  line: {
    channelAccessToken: { secret: true, env: "LINE_CHANNEL_ACCESS_TOKEN", max: 500 },
    channelSecret: { secret: true, env: "LINE_CHANNEL_SECRET", max: 100 },
    notifyTo: { secret: false, env: "LINE_TO", max: 100 },
  },
  slip2go: {
    apiUrl: { secret: false, env: "SLIP2GO_API_URL", max: 200 },
    secretKey: { secret: true, env: "SLIP2GO_SECRET_KEY", max: 300 },
    /** "off" = ตรวจแล้วให้แอดมินกดยืนยันเอง · อื่นๆ = สลิปผ่านแล้วยืนยันการชำระเงินให้อัตโนมัติ */
    autoConfirm: { secret: false, max: 10 },
  },
  meta: {
    appId: { secret: false, max: 50 },
    appSecret: { secret: true, max: 100 },
    pageId: { secret: false, max: 50 },
    pageAccessToken: { secret: true, max: 1000 },
    instagramAccountId: { secret: false, max: 50 },
    verifyToken: { secret: false, max: 100 },
  },
} satisfies Record<IntegrationProvider, Record<string, FieldDef>>;

type Fields<P extends IntegrationProvider> = keyof (typeof FIELDS)[P] & string;
export type ResolvedConfig<P extends IntegrationProvider> = Partial<Record<Fields<P>, string>>;

const cache = new Map<IntegrationProvider, { at: number; value: Record<string, string> }>();
const TTL = 10_000;

export function invalidateIntegrations() {
  cache.clear();
}

/** ค่าที่ใช้งานจริง (DB ก่อน แล้ว .env) — ใช้ฝั่ง server เท่านั้น */
export async function getIntegration<P extends IntegrationProvider>(provider: P): Promise<ResolvedConfig<P>> {
  const hit = cache.get(provider);
  if (hit && Date.now() - hit.at < TTL) return hit.value as ResolvedConfig<P>;
  const { integrations } = await cols();
  const doc = await integrations.findOne({ _id: provider });
  const value: Record<string, string> = {};
  for (const [name, def] of Object.entries(FIELDS[provider]) as [string, FieldDef][]) {
    const fromDb = def.secret ? doc?.secrets?.[name] && decryptSecret(doc.secrets[name].enc) : doc?.values?.[name];
    const v = fromDb || (def.env ? process.env[def.env] : undefined);
    if (v) value[name] = v;
  }
  cache.set(provider, { at: Date.now(), value });
  return value as ResolvedConfig<P>;
}

/** สำหรับแสดงในหลังบ้าน — ไม่ส่งค่าลับออกไป */
export type AdminField = {
  secret: boolean;
  value?: string; // เฉพาะค่าที่ไม่ลับ
  set: boolean;
  preview?: string; // ค่าลับ: 4 ตัวท้าย
  source?: "db" | "env";
  broken?: boolean; // เก็บไว้แต่ถอดรหัสไม่ได้ (SESSION_SECRET เปลี่ยน)
};

export async function getIntegrationForAdmin(provider: IntegrationProvider) {
  const { integrations } = await cols();
  const doc = await integrations.findOne({ _id: provider });
  const fields: Record<string, AdminField> = {};
  for (const [name, def] of Object.entries(FIELDS[provider]) as [string, FieldDef][]) {
    const envVal = def.env ? process.env[def.env] : undefined;
    if (def.secret) {
      const stored = doc?.secrets?.[name];
      const ok = stored ? decryptSecret(stored.enc) !== undefined : false;
      if (stored && ok) fields[name] = { secret: true, set: true, preview: stored.preview, source: "db" };
      else if (envVal) fields[name] = { secret: true, set: true, preview: envVal.slice(-4), source: "env", broken: Boolean(stored) };
      else fields[name] = { secret: true, set: false, broken: Boolean(stored) };
    } else {
      const v = doc?.values?.[name];
      if (v) fields[name] = { secret: false, set: true, value: v, source: "db" };
      else if (envVal) fields[name] = { secret: false, set: true, value: envVal, source: "env" };
      else fields[name] = { secret: false, set: false };
    }
  }
  return { fields, updatedAt: doc?.updatedAt, updatedBy: doc?.updatedBy };
}

/**
 * บันทึก: string = ตั้งค่า, "" หรือ null = ลบ (กลับไปใช้ .env ถ้ามี), ไม่ส่งมา = คงเดิม
 */
export async function saveIntegration(provider: IntegrationProvider, patch: Record<string, string | null | undefined>, by: string) {
  const defs = FIELDS[provider] as Record<string, FieldDef>;
  const $set: Record<string, unknown> = { updatedAt: new Date(), updatedBy: by };
  const $unset: Record<string, ""> = {};
  for (const [name, raw] of Object.entries(patch)) {
    const def = defs[name];
    if (!def) throw badRequest(`ไม่รู้จักช่อง ${name}`);
    if (raw === undefined) continue;
    const v = raw?.trim() ?? "";
    if (v.length > def.max) throw badRequest(`ค่า ${name} ยาวเกินไป`);
    if (/\s/.test(v)) throw badRequest(`ค่า ${name} ต้องไม่มีช่องว่าง`);
    const path = `${def.secret ? "secrets" : "values"}.${name}`;
    if (!v) $unset[path] = "";
    else $set[path] = def.secret ? { enc: encryptSecret(v), preview: v.slice(-4) } : v;
  }
  const { integrations } = await cols();
  await integrations.updateOne(
    { _id: provider },
    { $set, ...(Object.keys($unset).length ? { $unset } : {}) },
    { upsert: true },
  );
  invalidateIntegrations();
}

export const newVerifyToken = () => randomBytes(16).toString("hex");
