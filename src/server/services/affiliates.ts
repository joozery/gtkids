import "server-only";
import { createHash, randomBytes, randomInt, randomUUID } from "node:crypto";
import type { Filter } from "mongodb";
import type { OrderStatus } from "@/lib/types";
import type { Context, MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { cols } from "../db";
import { ApiError } from "../errors";
import type { AffiliateDoc, OrderDoc } from "../types";
import { commissionState, type AffiliateRate, type CommissionState } from "@/lib/affiliate";
import { hashPassword, verifyPassword } from "./auth";
import { identityKey, toIdentity } from "./customers";
import type { OAuthProfile } from "./oauth";
import { getSettings } from "./settings";

export const AFFILIATE_COOKIE = "gt_aff";
const SESSION_DAYS = 30;
const INVITE_DAYS = 7;

const sha256 = (s: string) => createHash("sha256").update(s).digest("base64url");

/** ตัวอักษรที่อ่านไม่สับสน (ไม่มี 0/O/1/I) */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function randomCode(len = 6) {
  return Array.from({ length: len }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
}

export type AffiliateEnv = { Variables: { affiliate: AffiliateDoc } };

/** อัตราคอมที่ใช้จริง: ของคนนั้น ถ้าไม่ตั้งไว้ใช้ค่าเริ่มต้นของร้าน */
export async function effectiveRate(a: Pick<AffiliateDoc, "rate">): Promise<AffiliateRate> {
  if (a.rate) return a.rate;
  const s = (await getSettings()).affiliate;
  return { mode: s.mode, percent: s.percent, fixed: s.fixed };
}

/* ---------- คำเชิญ / สมัคร ---------- */

function newInvite() {
  const token = randomBytes(24).toString("base64url");
  return { token, inviteHash: sha256(token), inviteExpiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000) };
}

export async function createInvite(input: { name: string; code?: string; rate?: AffiliateDoc["rate"]; note?: string }) {
  const { affiliates } = await cols();
  const inv = newInvite();
  // ตรวจซ้ำในโค้ดด้วย (นอกจาก unique index) — กันกรณี index ยังไม่ถูกสร้าง
  if (input.code && (await affiliates.findOne({ code: input.code }, { projection: { _id: 1 } }))) {
    throw new ApiError(409, "code_taken", "รหัสนายหน้านี้มีคนใช้แล้ว");
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    const doc: AffiliateDoc = {
      _id: randomUUID(),
      name: input.name.trim(),
      code: input.code ?? randomCode(),
      status: "invited",
      inviteHash: inv.inviteHash,
      inviteExpiresAt: inv.inviteExpiresAt,
      ...(input.rate ? { rate: input.rate } : {}),
      ...(input.note ? { note: input.note } : {}),
      createdAt: new Date(),
    };
    try {
      await affiliates.insertOne(doc);
      return { doc, token: inv.token };
    } catch {
      if (input.code) throw new ApiError(409, "code_taken", "รหัสนายหน้านี้มีคนใช้แล้ว");
    }
  }
  throw new ApiError(500, "code_failed", "สร้างรหัสนายหน้าไม่สำเร็จ ลองใหม่อีกครั้ง");
}

/** ออกลิงก์เชิญใหม่ (ลิงก์เก่าใช้ไม่ได้) — ใช้ได้ทั้งตอนเชิญไม่สำเร็จ และตอนนายหน้าลืมรหัสผ่าน */
export async function reissueInvite(id: string) {
  const { affiliates } = await cols();
  const inv = newInvite();
  const res = await affiliates.updateOne(
    { _id: id },
    { $set: { inviteHash: inv.inviteHash, inviteExpiresAt: inv.inviteExpiresAt } },
  );
  if (!res.matchedCount) throw new ApiError(404, "not_found", "ไม่พบนายหน้า");
  return inv.token;
}

export async function findByInvite(token: string) {
  const { affiliates } = await cols();
  const a = await affiliates.findOne({ inviteHash: sha256(token), inviteExpiresAt: { $gt: new Date() } });
  if (!a || a.status === "suspended") return null;
  return a;
}

export async function acceptInvite(token: string, input: { username: string; password: string; name?: string }) {
  const a = await findByInvite(token);
  if (!a) throw new ApiError(410, "invite_invalid", "ลิงก์เชิญหมดอายุหรือถูกใช้ไปแล้ว ติดต่อร้านเพื่อขอลิงก์ใหม่");
  const { affiliates } = await cols();
  const username = input.username.trim().toLowerCase();
  try {
    const res = await affiliates.findOneAndUpdate(
      { _id: a._id, inviteHash: a.inviteHash },
      {
        $set: {
          username,
          passwordHash: await hashPassword(input.password),
          status: "active",
          acceptedAt: new Date(),
          ...(input.name?.trim() ? { name: input.name.trim() } : {}),
        },
        $unset: { inviteHash: "", inviteExpiresAt: "" },
      },
      { returnDocument: "after" },
    );
    if (!res) throw new ApiError(410, "invite_invalid", "ลิงก์เชิญถูกใช้ไปแล้ว");
    return res;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(409, "username_taken", "ชื่อผู้ใช้นี้มีอยู่แล้ว");
  }
}

/** รับคำเชิญด้วยบัญชี LINE/Google (ไม่ตั้งรหัสผ่าน) */
export async function acceptInviteWithIdentity(token: string, p: OAuthProfile) {
  const a = await findByInvite(token);
  if (!a) throw new ApiError(410, "invite_invalid", "ลิงก์เชิญหมดอายุหรือถูกใช้ไปแล้ว ติดต่อร้านเพื่อขอลิงก์ใหม่");
  const { affiliates } = await cols();
  // ตรวจในโค้ดด้วย (นอกจาก unique index) — บัญชีเดียวเป็นนายหน้าได้คนเดียว
  if (await affiliates.findOne({ identityKeys: identityKey(p) }, { projection: { _id: 1 } })) {
    throw new ApiError(409, "identity_taken", "บัญชีนี้ถูกใช้เป็นนายหน้าไปแล้ว");
  }
  try {
    const res = await affiliates.findOneAndUpdate(
      { _id: a._id, inviteHash: a.inviteHash },
      {
        $set: { status: "active", acceptedAt: new Date() },
        $unset: { inviteHash: "", inviteExpiresAt: "" },
        $push: { identities: toIdentity(p) },
        $addToSet: { identityKeys: identityKey(p) },
      },
      { returnDocument: "after" },
    );
    if (!res) throw new ApiError(410, "invite_invalid", "ลิงก์เชิญถูกใช้ไปแล้ว");
    return res;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError(409, "identity_taken", "บัญชีนี้ถูกใช้เป็นนายหน้าคนอื่นไปแล้ว");
  }
}

/** ผูกบัญชี LINE/Google เพิ่มให้นายหน้าที่ล็อกอินอยู่ */
export async function linkIdentity(id: string, p: OAuthProfile) {
  const { affiliates } = await cols();
  const key = identityKey(p);
  const other = await affiliates.findOne({ identityKeys: key });
  if (other && other._id !== id) throw new ApiError(409, "identity_taken", "บัญชีนี้ผูกกับนายหน้าคนอื่นอยู่แล้ว");
  if (other) return; // ผูกไว้แล้ว
  await affiliates.updateOne({ _id: id }, { $push: { identities: toIdentity(p) }, $addToSet: { identityKeys: key } });
}

export async function loginWithIdentity(p: OAuthProfile) {
  const { affiliates } = await cols();
  const a = await affiliates.findOne({ identityKeys: identityKey(p) });
  if (!a) throw new ApiError(404, "not_linked", "บัญชีนี้ยังไม่ได้ผูกกับนายหน้า — ล็อกอินด้วยรหัสผ่านแล้วผูกบัญชีในหน้านายหน้า หรือขอลิงก์เชิญจากร้าน");
  if (a.status !== "active") throw new ApiError(403, "suspended", "บัญชีนี้ถูกระงับ ติดต่อร้านค้า");
  return a;
}

/* ---------- ล็อกอิน / session (แยกจากหลังบ้าน) ---------- */

export async function loginAffiliate(username: string, password: string) {
  const { affiliates } = await cols();
  const a = await affiliates.findOne({ username: username.trim().toLowerCase() });
  if (!a?.passwordHash || !(await verifyPassword(password, a.passwordHash))) {
    throw new ApiError(401, "invalid_credentials", "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง");
  }
  if (a.status !== "active") throw new ApiError(403, "suspended", "บัญชีนี้ถูกระงับ ติดต่อร้านค้า");
  return a;
}

export async function startAffiliateSession(c: Context, id: string) {
  const token = randomBytes(32).toString("base64url");
  const { sessions } = await cols();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await sessions.insertOne({ _id: sha256(token), userId: id, expiresAt, createdAt: new Date() });
  setCookie(c, AFFILIATE_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "Lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function endAffiliateSession(c: Context) {
  const token = getCookie(c, AFFILIATE_COOKIE);
  if (token) {
    const { sessions } = await cols();
    await sessions.deleteOne({ _id: sha256(token) });
  }
  deleteCookie(c, AFFILIATE_COOKIE, { path: "/" });
}

export async function currentAffiliate(c: Context): Promise<AffiliateDoc | null> {
  const token = getCookie(c, AFFILIATE_COOKIE);
  if (!token) return null;
  const { sessions, affiliates } = await cols();
  const s = await sessions.findOne({ _id: sha256(token), expiresAt: { $gt: new Date() } });
  if (!s) return null;
  const a = await affiliates.findOne({ _id: s.userId });
  return a && a.status === "active" ? a : null;
}

export const requireAffiliate: MiddlewareHandler<AffiliateEnv> = async (c, next) => {
  const a = await currentAffiliate(c);
  if (!a) throw new ApiError(401, "unauthorized", "กรุณาเข้าสู่ระบบ");
  c.set("affiliate", a);
  await next();
};

/** ลบ session ทั้งหมดของนายหน้า (ตอนระงับบัญชี / ลบ) */
export async function revokeAffiliateSessions(id: string) {
  const { sessions } = await cols();
  await sessions.deleteMany({ userId: id });
}

/* ---------- อ้างอิงตอนสั่งซื้อ ---------- */

/** นายหน้าที่ใช้งานได้จากรหัส ?ref= (ระบบต้องเปิดอยู่ด้วย) */
export async function resolveRef(code: string | undefined | null) {
  if (!code) return null;
  const settings = await getSettings();
  if (!settings.affiliate.enabled) return null;
  const { affiliates } = await cols();
  return affiliates.findOne({ code: code.trim().toUpperCase(), status: "active" });
}

/* ---------- สรุปยอด ---------- */

export type AffiliateStats = Record<CommissionState, { orders: number; amount: number }> & { sales: number };

const emptyStats = (): AffiliateStats => ({
  pending: { orders: 0, amount: 0 },
  approved: { orders: 0, amount: 0 },
  paid: { orders: 0, amount: 0 },
  void: { orders: 0, amount: 0 },
  sales: 0,
});

/** สรุปค่าคอมต่อนายหน้า (ถ้าไม่ระบุ id = ทุกคน) */
export async function statsByAffiliate(id?: string) {
  const { orders } = await cols();
  const rows = await orders
    .aggregate<{ _id: { id: string; status: OrderDoc["status"]; method: OrderDoc["payment"]["method"]; paid: boolean }; n: number; commission: number; sales: number }>([
      { $match: id ? { "affiliate.id": id } : { affiliate: { $exists: true } } },
      {
        $group: {
          _id: {
            id: "$affiliate.id",
            status: "$status",
            method: "$payment.method",
            paid: { $gt: ["$affiliate.paidAt", null] },
          },
          n: { $sum: 1 },
          commission: { $sum: "$affiliate.commission" },
          sales: { $sum: "$subtotal" },
        },
      },
    ])
    .toArray();
  const out = new Map<string, AffiliateStats>();
  for (const r of rows) {
    const st = out.get(r._id.id) ?? emptyStats();
    const state = commissionState({ status: r._id.status, method: r._id.method, paidAt: r._id.paid ? new Date() : null });
    st[state].orders += r.n;
    st[state].amount += r.commission;
    if (state !== "void") st.sales += r.sales;
    out.set(r._id.id, st);
  }
  return out;
}

export { emptyStats };

/** เงื่อนไข Mongo ของออเดอร์ที่ "นับคอมแล้วแต่ยังไม่จ่าย" (ตรงกับ commissionState = approved) */
export function approvedUnpaidFilter(id: string): Filter<OrderDoc> {
  const eligible = (list: OrderStatus[]) => ({ $in: list });
  return {
    "affiliate.id": id,
    "affiliate.paidAt": { $exists: false },
    $or: [
      { "payment.method": { $ne: "cod" }, status: eligible(["paid", "packing", "shipped", "delivered"]) },
      { "payment.method": "cod", status: eligible(["shipped", "delivered"]) },
    ],
  };
}

export const publicAffiliate = (a: AffiliateDoc) => ({
  id: a._id,
  name: a.name,
  code: a.code,
  username: a.username,
  status: a.status,
  rate: a.rate ?? null,
  payout: a.payout ?? null,
  providers: (a.identities ?? []).map((i) => i.provider),
  hasPassword: Boolean(a.passwordHash),
});
