import "server-only";
import { createHash, randomBytes, randomUUID, scrypt as _scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Context, MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { cols } from "../db";
import { ApiError } from "../errors";
import type { UserDoc } from "../types";

const scrypt = promisify(_scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const SESSION_COOKIE = "gt_admin";
const SESSION_DAYS = 14;

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const [, saltB64, hashB64] = stored.split("$");
  if (!saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scrypt(password, Buffer.from(saltB64, "base64"), expected.length);
  return timingSafeEqual(actual, expected);
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("base64url");

export async function createUser(input: { username: string; name: string; password: string; role: UserDoc["role"] }) {
  const { users } = await cols();
  const doc: UserDoc = {
    _id: randomUUID(),
    username: input.username.trim().toLowerCase(),
    name: input.name.trim(),
    role: input.role,
    passwordHash: await hashPassword(input.password),
    createdAt: new Date(),
  };
  try {
    await users.insertOne(doc);
  } catch {
    throw new ApiError(409, "username_taken", "ชื่อผู้ใช้นี้มีอยู่แล้ว");
  }
  return doc;
}

export async function startSession(c: Context, userId: string) {
  const token = randomBytes(32).toString("base64url");
  const { sessions } = await cols();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await sessions.insertOne({ _id: sha256(token), userId, expiresAt, createdAt: new Date() });
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "Lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession(c: Context) {
  const token = getCookie(c, SESSION_COOKIE);
  if (token) {
    const { sessions } = await cols();
    await sessions.deleteOne({ _id: sha256(token) });
    invalidateSessionCache();
  }
  deleteCookie(c, SESSION_COOKIE, { path: "/" });
}

/**
 * session → user ในคำขอเดียว ($lookup) + cache ในหน่วยความจำ 15 วินาที
 * หลังบ้านยิง API หลายตัวพร้อมกันทุกหน้า — ไม่ต้องวิ่งไปฐานข้อมูล (VPS) ทุกครั้ง
 * ออกจากระบบ / แก้ผู้ใช้ → เรียก invalidateSessionCache()
 */
const SESSION_CACHE_MS = 15_000;
const sessionCache = new Map<string, { at: number; user: UserDoc | null }>();

export function invalidateSessionCache() {
  sessionCache.clear();
}

export async function currentUser(c: Context): Promise<UserDoc | null> {
  const token = getCookie(c, SESSION_COOKIE);
  if (!token) return null;
  const id = sha256(token);
  const hit = sessionCache.get(id);
  if (hit && Date.now() - hit.at < SESSION_CACHE_MS) return hit.user;

  const { sessions } = await cols();
  const [row] = await sessions
    .aggregate<{ user: UserDoc[] }>([
      { $match: { _id: id, expiresAt: { $gt: new Date() } } },
      { $limit: 1 },
      { $lookup: { from: "users", localField: "userId", foreignField: "_id", as: "user" } },
    ])
    .toArray();
  const user = row?.user[0] ?? null;
  if (sessionCache.size > 500) sessionCache.clear();
  sessionCache.set(id, { at: Date.now(), user });
  return user;
}

export type AdminEnv = { Variables: { user: UserDoc } };

export const requireAdmin: MiddlewareHandler<AdminEnv> = async (c, next) => {
  const user = await currentUser(c);
  if (!user) throw new ApiError(401, "unauthorized", "กรุณาเข้าสู่ระบบ");
  c.set("user", user);
  await next();
};

export const requireOwner: MiddlewareHandler<AdminEnv> = async (c, next) => {
  if (c.get("user").role !== "owner") throw new ApiError(403, "forbidden", "เฉพาะเจ้าของร้านเท่านั้น");
  await next();
};

/** กันเดารหัสผ่าน: 8 ครั้ง / 15 นาที ต่อ IP+username (เก็บในหน่วยความจำ) */
const attempts = new Map<string, { n: number; until: number }>();
export function checkLoginRate(key: string) {
  const a = attempts.get(key);
  if (a && a.until > Date.now() && a.n >= 8) {
    throw new ApiError(429, "too_many_attempts", "ลองเข้าสู่ระบบผิดหลายครั้ง กรุณารอ 15 นาที");
  }
}
export function recordLoginFailure(key: string) {
  const a = attempts.get(key);
  const until = Date.now() + 15 * 60_000;
  attempts.set(key, { n: a && a.until > Date.now() ? a.n + 1 : 1, until });
}
export function clearLoginFailures(key: string) {
  attempts.delete(key);
}

/** id ของ session ที่ใช้อยู่ในคำขอนี้ (ไว้เว้นไม่ให้ตัวเองหลุดตอนเปลี่ยนรหัสผ่าน) */
export function currentSessionId(c: Context): string | null {
  const token = getCookie(c, SESSION_COOKIE);
  return token ? sha256(token) : null;
}

export function publicUser(u: UserDoc) {
  return { id: u._id, username: u.username, name: u.name, role: u.role };
}

/** API key สำหรับเชื่อมสต็อกกับระบบอื่น */
export function newApiKey() {
  const key = `gtk_${randomBytes(24).toString("base64url")}`;
  return { key, hash: sha256(key), preview: `${key.slice(0, 8)}…${key.slice(-4)}` };
}
export const hashApiKey = sha256;
