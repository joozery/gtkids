/** งานเบื้องหลังตอนเซิร์ฟเวอร์เริ่ม: ยกเลิกออเดอร์ที่ไม่ชำระเงินภายในเวลา + คืนสต็อก ทุก 1 นาที */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.MONGODB_URI) return;
  const { expireOverdueOrders } = await import("./server/services/orders");
  const g = globalThis as { __gtExpireTimer?: NodeJS.Timeout };
  if (g.__gtExpireTimer) return;
  g.__gtExpireTimer = setInterval(() => {
    expireOverdueOrders().catch((e) => console.error("[expire]", e));
  }, 60_000);
  g.__gtExpireTimer.unref?.();
}
