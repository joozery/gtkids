import { Hono } from "hono";
import { ApiError } from "../../errors";
import { parse, z } from "../../validate";
import { type AdminEnv, requireOwner } from "../../services/auth";
import { FIELDS, getIntegration, getIntegrationForAdmin, newVerifyToken, saveIntegration } from "../../services/integrations";
import { getLineBotInfo, lineStatus, pushLine } from "../../services/line";
import { getPageSubscription, graph, metaStatus, subscribePage } from "../../services/meta";
import { canEncrypt } from "../../services/secrets";
import { slip2goConfig } from "../../services/slip2go";
import { isR2Configured } from "../../services/storage";

export const integrationRoutes = new Hono<AdminEnv>();

const providerSchema = z.enum(["line", "meta", "slip2go"]);
const fieldValue = z.string().max(1000).nullable().optional();

integrationRoutes.get("/", async (c) => {
  const [line, meta, slip2go, status, mStatus, sCfg] = await Promise.all([getIntegrationForAdmin("line"), getIntegrationForAdmin("meta"), getIntegrationForAdmin("slip2go"), lineStatus(), metaStatus(), slip2goConfig()]);
  return c.json({
    line: { ...line, status },
    meta: { ...meta, status: mStatus },
    slip2go: { ...slip2go, status: { ready: sCfg.ready } },
    r2: isR2Configured(),
    canEncrypt: canEncrypt(),
  });
});

integrationRoutes.put("/:provider", requireOwner, async (c) => {
  const provider = parse(providerSchema, c.req.param("provider"));
  const keys = Object.keys(FIELDS[provider]);
  const body = parse(z.record(z.string(), fieldValue), await c.req.json());
  const unknown = Object.keys(body).find((k) => !keys.includes(k));
  if (unknown) throw new ApiError(400, "invalid_input", `ไม่รู้จักช่อง ${unknown}`);

  // Meta: สร้าง verify token ให้อัตโนมัติถ้ายังไม่มี (ใช้ตอนตั้ง webhook ใน Meta)
  if (provider === "meta" && !body.verifyToken && !(await getIntegration("meta")).verifyToken) body.verifyToken = newVerifyToken();

  await saveIntegration(provider, body, c.get("user").name);
  return c.json({ ok: true });
});

/** ตรวจว่า token ใช้ได้ — คืนชื่อ LINE OA */
integrationRoutes.post("/line/test", async (c) => {
  const { channelAccessToken } = await getIntegration("line");
  if (!channelAccessToken) throw new ApiError(400, "not_configured", "ยังไม่ได้ใส่ Channel access token");
  const info = await getLineBotInfo(channelAccessToken).catch(() => null);
  if (!info) throw new ApiError(400, "invalid_token", "LINE ไม่ยอมรับ Channel access token นี้ — ตรวจสอบว่าคัดลอกครบ และยังไม่หมดอายุ");
  return c.json({ ok: true, bot: info });
});

integrationRoutes.post("/line/test-notify", async (c) => {
  const res = await pushLine(`✅ ทดสอบการแจ้งเตือนจากหลังบ้าน GT Kids (${c.get("user").name})`);
  if (!res.ok) {
    throw new ApiError(400, "send_failed", res.error === "not_configured" ? "ยังไม่ได้ตั้งผู้รับแจ้งเตือน" : `ส่งไม่สำเร็จ: ${res.error}`);
  }
  return c.json({ ok: true });
});

/** ตรวจ Secret key ของ Slip2Go — ดึงข้อมูลบัญชี/โควต้าคงเหลือ */
integrationRoutes.post("/slip2go/test", async (c) => {
  const { ready, apiUrl, secretKey } = await slip2goConfig();
  if (!ready) throw new ApiError(400, "not_configured", "ต้องใส่ API URL และ Secret key ก่อน");
  let res: Response;
  try {
    res = await fetch(`${apiUrl}/api/account/info`, { headers: { Authorization: `Bearer ${secretKey}` }, signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new ApiError(400, "unreachable", "เชื่อมต่อ API URL ไม่ได้ — ตรวจว่าคัดลอกมาครบ (ขึ้นต้นด้วย https://)");
  }
  const body = (await res.json().catch(() => ({}))) as { code?: string; message?: string; data?: Record<string, unknown> };
  if (body.code === "401002" || body.code === "401001") throw new ApiError(400, "invalid_key", "Slip2Go ไม่ยอมรับ Secret key นี้ — ตรวจว่าคัดลอกถูกร้านและครบทั้งเส้น");
  if (body.code === "401007") throw new ApiError(400, "ip_blocked", "Slip2Go บล็อก IP ของเซิร์ฟเวอร์ — ตั้ง IP Whitelist เป็น * (ทั้งหมด) เพราะ Vercel ไม่มี IP คงที่");
  if (body.code === "401004") throw new ApiError(400, "expired", "แพ็กเกจ Slip2Go หมดอายุ");
  if (!res.ok || body.code !== "200001") throw new ApiError(400, "test_failed", `Slip2Go ตอบกลับ ${body.code ?? `HTTP ${res.status}`}${body.message ? `: ${body.message}` : ""}`);
  const d = body.data ?? {};
  return c.json({ ok: true, tokenRemaining: d.tokenRemaining, quotaQrRemaining: d.quotaQrRemaining, estimatedQuotaSlip: d.estimatedQuotaSlip });
});

/** ตรวจ Page access token กับ Graph API — คืนชื่อเพจ, IG ที่ผูกไว้ และสถานะการรับข้อความ */
integrationRoutes.post("/meta/test", async (c) => {
  const { pageId, pageAccessToken } = await getIntegration("meta");
  if (!pageId || !pageAccessToken) throw new ApiError(400, "not_configured", "ต้องใส่ Page ID และ Page access token ก่อน");
  // /me กับ Page token = ตัวเพจเอง; ถ้าอ่านไม่ได้ (ขาด pages_read_engagement) ลอง subscribed_apps ที่ระบบใช้จริง
  const r = await graph<{ id?: string; name?: string }>("/me?fields=id,name");
  let pageName: string | undefined;
  let readNote: string | undefined;
  if (r.ok && r.data.id) {
    if (r.data.id !== pageId) {
      throw new ApiError(400, "page_mismatch", `token นี้เป็นของเพจ “${r.data.name ?? r.data.id}” (ID ${r.data.id}) แต่ Page ID ที่กรอกคือ ${pageId} — ใช้ ID และ token ของเพจเดียวกัน`);
    }
    pageName = r.data.name ?? r.data.id;
  } else {
    const probe = await graph<unknown>(`/${encodeURIComponent(pageId)}/subscribed_apps`);
    if (!probe.ok) {
      const why = r.ok ? "" : `: ${r.error.message}`;
      throw new ApiError(400, "invalid_token", `Facebook ไม่ยอมรับ token นี้${why} — ตรวจด้วย Access Token Debugger ว่า token เป็นชนิด Page, Profile ID ตรงกับ Page ID และมีสิทธิ์ pages_messaging / pages_manage_metadata`);
    }
    pageName = `เพจ ${pageId}`;
    readNote = "อ่านชื่อเพจไม่ได้ (ขาด pages_read_engagement) แต่ token ใช้จัดการ webhook ได้";
  }
  const ig = await graph<{ instagram_business_account?: { id: string; username?: string } }>(
    `/${encodeURIComponent(pageId)}?fields=instagram_business_account{id,username}`,
  );
  const igAccount = ig.ok ? (ig.data.instagram_business_account ?? null) : null;
  const fields = await getPageSubscription();
  return c.json({
    ok: true,
    page: { name: pageName },
    note: readNote ?? null,
    instagram: igAccount,
    instagramLookup: ig.ok ? "ok" : "no_permission",
    subscribed: Boolean(fields?.includes("messages")),
  });
});

/** ให้เพจส่งข้อความ (webhook) มาที่แอป — ต้องทำครั้งเดียวหลังใส่ token */
integrationRoutes.post("/meta/subscribe", requireOwner, async (c) => {
  const r = await subscribePage();
  if (!r.ok) throw new ApiError(400, "subscribe_failed", `เปิดรับข้อความไม่สำเร็จ: ${r.error.message} — ตรวจว่า token มีสิทธิ์ pages_messaging และ pages_manage_metadata`);
  return c.json({ ok: true });
});
