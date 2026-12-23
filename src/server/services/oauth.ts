import "server-only";
import { randomBytes } from "node:crypto";
import type { Context } from "hono";
import { ApiError } from "../errors";
import type { OAuthProvider } from "../types";

/**
 * ล็อกอินด้วย LINE / Google (OAuth 2.0 authorization code — แลก code ที่ฝั่งเซิร์ฟเวอร์)
 * ตั้งค่าด้วย env: LINE_LOGIN_CHANNEL_ID/SECRET และ GOOGLE_CLIENT_ID/SECRET
 * ผู้ให้บริการที่ยังไม่ตั้งค่าจะไม่แสดงปุ่ม
 */
export type OAuthProfile = { provider: OAuthProvider; sub: string; name: string; email?: string; picture?: string };

type Cfg = { id: string; secret: string };
const cfg = (p: OAuthProvider): Cfg | null => {
  const [id, secret] =
    p === "line"
      ? [process.env.LINE_LOGIN_CHANNEL_ID, process.env.LINE_LOGIN_CHANNEL_SECRET]
      : [process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET];
  return id && secret ? { id, secret } : null;
};

export const enabledProviders = () => ({ line: Boolean(cfg("line")), google: Boolean(cfg("google")) });
export const isProvider = (p: string): p is OAuthProvider => p === "line" || p === "google";

/** origin ของเว็บ (ต้องตรงกับ Callback URL ที่ลงทะเบียนไว้) — ตั้ง SITE_URL ได้ ไม่งั้นใช้จากคำขอ */
export function siteOrigin(c: Context) {
  const fixed = process.env.SITE_URL?.replace(/\/$/, "");
  if (fixed) return fixed;
  const host = c.req.header("x-forwarded-host") ?? c.req.header("host") ?? new URL(c.req.url).host;
  const proto = c.req.header("x-forwarded-proto")?.split(",")[0] ?? (host.startsWith("localhost") ? "http" : new URL(c.req.url).protocol.replace(":", ""));
  return `${proto}://${host}`;
}

export const callbackUrl = (c: Context, p: OAuthProvider) => `${siteOrigin(c)}/api/auth/${p}/callback`;
export const newState = () => randomBytes(24).toString("base64url");

export function authorizeUrl(c: Context, p: OAuthProvider, state: string, nonce: string) {
  const conf = cfg(p);
  if (!conf) throw new ApiError(503, "provider_disabled", "ยังไม่เปิดใช้การเข้าสู่ระบบด้วยบริการนี้");
  const params = new URLSearchParams({ response_type: "code", client_id: conf.id, redirect_uri: callbackUrl(c, p), state });
  if (p === "line") {
    params.set("scope", "profile openid email");
    params.set("nonce", nonce);
    return `https://access.line.me/oauth2/v2.1/authorize?${params}`;
  }
  params.set("scope", "openid email profile");
  params.set("prompt", "select_account");
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

async function postForm(url: string, body: Record<string, string>) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body),
    signal: AbortSignal.timeout(10_000),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new ApiError(502, "oauth_failed", "เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่");
  return data;
}

/** แลก code เป็นข้อมูลผู้ใช้ — ข้อมูลมาจากการเรียกเซิร์ฟเวอร์ผู้ให้บริการโดยตรง (ไม่เชื่อค่าจากเบราว์เซอร์) */
export async function fetchProfile(c: Context, p: OAuthProvider, code: string, nonce: string): Promise<OAuthProfile> {
  const conf = cfg(p);
  if (!conf) throw new ApiError(503, "provider_disabled", "ยังไม่เปิดใช้การเข้าสู่ระบบด้วยบริการนี้");
  const redirect_uri = callbackUrl(c, p);

  if (p === "line") {
    const tok = await postForm("https://api.line.me/oauth2/v2.1/token", {
      grant_type: "authorization_code", code, redirect_uri, client_id: conf.id, client_secret: conf.secret,
    });
    const idToken = String(tok.id_token ?? "");
    if (!idToken) throw new ApiError(502, "oauth_failed", "เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่");
    // LINE ตรวจลายเซ็น/aud/exp/nonce ให้ที่ endpoint นี้
    const v = await postForm("https://api.line.me/oauth2/v2.1/verify", { id_token: idToken, client_id: conf.id, nonce });
    if (!v.sub) throw new ApiError(502, "oauth_failed", "เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่");
    return {
      provider: "line",
      sub: String(v.sub),
      name: String(v.name ?? "ลูกค้า LINE"),
      email: typeof v.email === "string" && v.email ? v.email.toLowerCase() : undefined,
      picture: typeof v.picture === "string" ? v.picture : undefined,
    };
  }

  const tok = await postForm("https://oauth2.googleapis.com/token", {
    grant_type: "authorization_code", code, redirect_uri, client_id: conf.id, client_secret: conf.secret,
  });
  const access = String(tok.access_token ?? "");
  if (!access) throw new ApiError(502, "oauth_failed", "เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่");
  const res = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${access}` }, signal: AbortSignal.timeout(10_000) });
  const u = (await res.json().catch(() => ({}))) as { sub?: string; name?: string; email?: string; email_verified?: boolean; picture?: string };
  if (!res.ok || !u.sub) throw new ApiError(502, "oauth_failed", "เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่");
  return {
    provider: "google",
    sub: u.sub,
    name: u.name ?? u.email ?? "ลูกค้า Google",
    email: u.email_verified && u.email ? u.email.toLowerCase() : undefined,
    picture: u.picture,
  };
}
