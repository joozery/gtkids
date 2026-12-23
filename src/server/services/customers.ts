import "server-only";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { Context, MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { cols } from "../db";
import { ApiError } from "../errors";
import type { CustomerDoc, OAuthIdentity } from "../types";
import type { OAuthProfile } from "./oauth";

export const CUSTOMER_COOKIE = "gt_cust";
const SESSION_DAYS = 30;
const sha256 = (s: string) => createHash("sha256").update(s).digest("base64url");

export const identityKey = (p: Pick<OAuthProfile, "provider" | "sub">) => `${p.provider}:${p.sub}`;
export const toIdentity = (p: OAuthProfile): OAuthIdentity => ({
  provider: p.provider,
  sub: p.sub,
  name: p.name,
  ...(p.email ? { email: p.email } : {}),
  ...(p.picture ? { picture: p.picture } : {}),
  linkedAt: new Date(),
});

/** หาลูกค้าจากบัญชี LINE/Google — ไม่พบก็สร้างใหม่ (ถ้าอีเมลที่ Google ยืนยันแล้วตรงกับลูกค้าเดิม จะผูกเข้าบัญชีเดิม) */
export async function signInCustomer(p: OAuthProfile): Promise<CustomerDoc> {
  const { customers } = await cols();
  const key = identityKey(p);
  const now = new Date();

  let c = await customers.findOne({ identityKeys: key });
  // รวมบัญชีตามอีเมลเฉพาะอีเมลที่ Google ยืนยันแล้วเท่านั้น (อีเมลจาก LINE ไม่การันตีว่าผู้ใช้เป็นเจ้าของ จึงไม่ใช้จับคู่ — กันสวมบัญชีคนอื่น)
  const verifiedEmail = p.provider === "google" ? p.email : undefined;
  if (!c && verifiedEmail) {
    c = await customers.findOne({ email: verifiedEmail });
    if (c) {
      await customers.updateOne({ _id: c._id }, { $push: { identities: toIdentity(p) }, $addToSet: { identityKeys: key } });
    }
  }
  if (c) {
    await customers.updateOne({ _id: c._id }, { $set: { lastLoginAt: now, ...(p.picture ? { picture: p.picture } : {}) } });
    return (await customers.findOne({ _id: c._id }))!;
  }
  const doc: CustomerDoc = {
    _id: randomUUID(),
    name: p.name,
    ...(verifiedEmail ? { email: verifiedEmail } : {}),
    ...(p.picture ? { picture: p.picture } : {}),
    identities: [toIdentity(p)],
    identityKeys: [key],
    createdAt: now,
    lastLoginAt: now,
  };
  try {
    await customers.insertOne(doc);
  } catch {
    // ล็อกอินพร้อมกันสองแท็บ — อีกแท็บสร้างไปแล้ว
    const again = await customers.findOne({ identityKeys: key });
    if (again) return again;
    throw new ApiError(500, "signup_failed", "สร้างบัญชีไม่สำเร็จ กรุณาลองใหม่");
  }
  return doc;
}

export async function startCustomerSession(c: Context, id: string) {
  const token = randomBytes(32).toString("base64url");
  const { sessions } = await cols();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await sessions.insertOne({ _id: sha256(token), userId: id, expiresAt, createdAt: new Date() });
  setCookie(c, CUSTOMER_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "Lax", path: "/", expires: expiresAt });
}

export async function endCustomerSession(c: Context) {
  const token = getCookie(c, CUSTOMER_COOKIE);
  if (token) {
    const { sessions } = await cols();
    await sessions.deleteOne({ _id: sha256(token) });
  }
  deleteCookie(c, CUSTOMER_COOKIE, { path: "/" });
}

export async function currentCustomer(c: Context): Promise<CustomerDoc | null> {
  const token = getCookie(c, CUSTOMER_COOKIE);
  if (!token) return null;
  const { sessions, customers } = await cols();
  const s = await sessions.findOne({ _id: sha256(token), expiresAt: { $gt: new Date() } });
  return s ? customers.findOne({ _id: s.userId }) : null;
}

export type CustomerEnv = { Variables: { customer: CustomerDoc } };
export const requireCustomer: MiddlewareHandler<CustomerEnv> = async (c, next) => {
  const cust = await currentCustomer(c);
  if (!cust) throw new ApiError(401, "unauthorized", "กรุณาเข้าสู่ระบบ");
  c.set("customer", cust);
  await next();
};

export const publicCustomer = (c: CustomerDoc) => ({
  id: c._id,
  name: c.name,
  email: c.email ?? null,
  picture: c.picture ?? null,
  providers: c.identities.map((i) => i.provider),
  profile: c.profile ?? null,
  application: c.affiliateApplication
    ? { status: c.affiliateApplication.status, decisionNote: c.affiliateApplication.decisionNote ?? "", submittedAt: c.affiliateApplication.submittedAt }
    : null,
});
