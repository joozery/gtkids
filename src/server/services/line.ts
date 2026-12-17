import "server-only";

/**
 * แจ้งเตือนเข้า LINE ผ่าน LINE Messaging API (LINE Notify ปิดบริการไปแล้ว)
 * ต้องตั้ง LINE_CHANNEL_ACCESS_TOKEN และ LINE_TO (userId / groupId ที่จะรับข้อความ)
 * ไม่ตั้งค่า = ข้ามเงียบๆ — การแจ้งเตือนต้องไม่ทำให้การสั่งซื้อล้ม
 */
export function isLineConfigured() {
  return Boolean(process.env.LINE_CHANNEL_ACCESS_TOKEN && process.env.LINE_TO);
}

export async function pushLine(text: string): Promise<{ ok: boolean; error?: string }> {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  const to = process.env.LINE_TO;
  if (!token || !to) return { ok: false, error: "not_configured" };
  try {
    const res = await fetch("https://api.line.me/v2/bot/message/push", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ to, messages: [{ type: "text", text: text.slice(0, 4900) }] }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) {
      const error = `${res.status} ${await res.text().catch(() => "")}`;
      console.warn("[line] push failed:", error);
      return { ok: false, error };
    }
    return { ok: true };
  } catch (e) {
    console.warn("[line] push error:", (e as Error).message);
    return { ok: false, error: (e as Error).message };
  }
}

/** ยิงแล้วไม่รอ */
export function notifyLine(text: string) {
  void pushLine(text);
}
