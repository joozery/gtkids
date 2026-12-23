const KEY = "gtkids-ref";

/** เก็บรหัสนายหน้าไว้ในเครื่องลูกค้า ใช้ได้จนครบจำนวนวันที่ร้านตั้ง (ลิงก์ล่าสุดชนะ) */
export function storeRef(code: string, days: number) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ code, exp: Date.now() + days * 86_400_000 }));
  } catch {
    // ignore (private mode)
  }
}

export function getStoredRef(): string | undefined {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as { code: string; exp: number } | null;
    if (!v) return undefined;
    if (v.exp < Date.now()) {
      localStorage.removeItem(KEY);
      return undefined;
    }
    return v.code;
  } catch {
    return undefined;
  }
}

/** ตรวจรหัสกับ server แล้วเก็บ — คืนค่า true ถ้ารหัสใช้ได้ */
export async function captureRef(code: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/ref/${encodeURIComponent(code)}`, { cache: "no-store" });
    const data = (await res.json()) as { valid: boolean; code?: string; windowDays?: number };
    if (data.valid && data.code) {
      storeRef(data.code, data.windowDays ?? 7);
      return true;
    }
  } catch {
    // ไม่กระทบการใช้งานของลูกค้า
  }
  return false;
}
