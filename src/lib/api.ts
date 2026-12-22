/** เรียก API ฝั่ง client — โยน Error พร้อมข้อความภาษาไทยจาก server */
export class ApiClientError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
}

/** body เป็น FormData = อัปโหลดไฟล์ (multipart) ไม่งั้นส่งเป็น JSON */
export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const form = init.body instanceof FormData;
  const res = await fetch(`/api${path}`, {
    method: init.method ?? (init.body === undefined ? "GET" : "POST"),
    headers: init.body === undefined || form ? undefined : { "Content-Type": "application/json" },
    body: init.body === undefined ? undefined : form ? (init.body as FormData) : JSON.stringify(init.body),
    credentials: "same-origin",
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = data?.error ?? {};
    throw new ApiClientError(res.status, e.code ?? "error", e.message ?? "เกิดข้อผิดพลาด กรุณาลองใหม่", e.details);
  }
  return data as T;
}

/** fetcher สำหรับ SWR */
export const swrFetcher = <T,>(path: string) => api<T>(path);
