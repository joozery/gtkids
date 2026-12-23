import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { cols } from "../db";
import { ApiError } from "../errors";
import {
  acceptInviteWithIdentity,
  currentAffiliate,
  linkIdentity,
  loginWithIdentity,
  startAffiliateSession,
} from "../services/affiliates";
import { signInCustomer, startCustomerSession } from "../services/customers";
import { authorizeUrl, enabledProviders, fetchProfile, isProvider, newState } from "../services/oauth";
import type { OAuthStateDoc } from "../types";

/** ล็อกอินด้วย LINE / Google — /api/auth/* */
export const authLoginRoutes = new Hono();

const STATE_COOKIE = "gt_oauth";
const INTENTS = ["customer", "affiliate-login", "affiliate-link", "affiliate-join"] as const;

/** กัน open redirect: รับเฉพาะ path ภายในเว็บ */
const safeNext = (n: string | undefined) => (n && /^\/(?![/\\])/.test(n) ? n : undefined);

/** ปุ่มที่ควรแสดง (ตามที่ตั้งค่า env ไว้) */
authLoginRoutes.get("/providers", (c) => {
  c.header("Cache-Control", "no-store");
  return c.json(enabledProviders());
});

function failTarget(s: Pick<OAuthStateDoc, "intent" | "inviteToken" | "next">) {
  if (s.intent === "customer") return `/login${s.next ? `?next=${encodeURIComponent(s.next)}&` : "?"}`;
  if (s.intent === "affiliate-join") return `/affiliate/join/${encodeURIComponent(s.inviteToken ?? "x")}?`;
  if (s.intent === "affiliate-link") return "/affiliate?";
  return "/affiliate/login?";
}
const withError = (base: string, message: string) => `${base}error=${encodeURIComponent(message)}`;

authLoginRoutes.get("/:provider/start", async (c) => {
  const provider = c.req.param("provider");
  if (!isProvider(provider)) throw new ApiError(404, "not_found", "ไม่พบบริการนี้");
  const intent = c.req.query("intent") ?? "customer";
  if (!(INTENTS as readonly string[]).includes(intent)) throw new ApiError(400, "bad_intent", "คำขอไม่ถูกต้อง");
  const doc: OAuthStateDoc = {
    _id: newState(),
    provider,
    intent: intent as OAuthStateDoc["intent"],
    nonce: newState(),
    next: safeNext(c.req.query("next")),
    expiresAt: new Date(Date.now() + 10 * 60_000),
  };
  if (doc.intent === "affiliate-join") doc.inviteToken = c.req.query("token")?.slice(0, 100);
  if (doc.intent === "affiliate-link") {
    const a = await currentAffiliate(c);
    if (!a) return c.redirect("/affiliate/login");
    doc.affiliateId = a._id;
  }

  if (!enabledProviders()[provider]) return c.redirect(withError(failTarget(doc), "ยังไม่เปิดใช้การเข้าสู่ระบบด้วยบริการนี้"));
  const { oauthStates } = await cols();
  await oauthStates.insertOne(doc);
  // คุกกี้ผูก state กับเบราว์เซอร์นี้ (กัน CSRF) — callback เป็นการเปิดหน้าจากภายนอก จึงใช้ Lax
  setCookie(c, STATE_COOKIE, doc._id, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "Lax", path: "/api/auth", maxAge: 600 });
  return c.redirect(authorizeUrl(c, provider, doc._id, doc.nonce));
});

authLoginRoutes.get("/:provider/callback", async (c) => {
  const provider = c.req.param("provider");
  if (!isProvider(provider)) throw new ApiError(404, "not_found", "ไม่พบบริการนี้");
  const state = c.req.query("state") ?? "";
  const cookieState = getCookie(c, STATE_COOKIE);
  deleteCookie(c, STATE_COOKIE, { path: "/api/auth" });

  const { oauthStates } = await cols();
  // ใช้ได้ครั้งเดียว: ดึงแล้วลบทันที
  const st = state && cookieState === state ? await oauthStates.findOneAndDelete({ _id: state, provider, expiresAt: { $gt: new Date() } }) : null;
  if (!st) return c.redirect(withError("/login?", "การเข้าสู่ระบบหมดอายุหรือไม่ถูกต้อง กรุณาลองใหม่"));

  const fail = (msg: string) => c.redirect(withError(failTarget(st), msg));
  const code = c.req.query("code");
  if (c.req.query("error") || !code) return fail("ยกเลิกการเข้าสู่ระบบ");

  try {
    const profile = await fetchProfile(c, provider, code, st.nonce);

    if (st.intent === "customer") {
      const cust = await signInCustomer(profile);
      await startCustomerSession(c, cust._id);
      return c.redirect(st.next ?? "/account");
    }
    if (st.intent === "affiliate-login") {
      const a = await loginWithIdentity(profile);
      await startAffiliateSession(c, a._id);
      return c.redirect("/affiliate");
    }
    if (st.intent === "affiliate-link") {
      if (!st.affiliateId) return fail("เซสชันหมดอายุ กรุณาล็อกอินใหม่");
      await linkIdentity(st.affiliateId, profile);
      return c.redirect("/affiliate?linked=1");
    }
    // affiliate-join
    if (!st.inviteToken) return fail("ลิงก์เชิญไม่ถูกต้อง");
    const a = await acceptInviteWithIdentity(st.inviteToken, profile);
    await startAffiliateSession(c, a._id);
    return c.redirect("/affiliate");
  } catch (e) {
    if (e instanceof ApiError) return fail(e.message);
    console.error("[oauth]", e);
    return fail("เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่");
  }
});
