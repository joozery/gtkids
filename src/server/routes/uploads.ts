import { Hono } from "hono";
import { ApiError } from "../errors";
import { isR2Configured, readLocal, verifyLocalSig, writeLocal } from "../services/storage";

/** ที่เก็บไฟล์สำรองตอนยังไม่ได้ตั้งค่า R2 (ใช้ตอนพัฒนาเท่านั้น) */
export const uploadRoutes = new Hono();

uploadRoutes.put("/local/*", async (c) => {
  if (isR2Configured()) throw new ApiError(404, "not_found", "not found");
  const key = c.req.path.split("/uploads/local/")[1] ?? "";
  if (!verifyLocalSig(key, c.req.query("sig"))) throw new ApiError(403, "bad_signature", "ลิงก์อัปโหลดไม่ถูกต้องหรือหมดอายุ");
  await writeLocal(key, await c.req.arrayBuffer(), c.req.header("content-type") ?? "");
  return c.body(null, 204);
});

uploadRoutes.get("/local/*", async (c) => {
  if (isR2Configured()) throw new ApiError(404, "not_found", "not found");
  const key = c.req.path.split("/uploads/local/")[1] ?? "";
  if (key.startsWith("slips/")) {
    const exp = Number(c.req.query("exp"));
    if (!(exp > Date.now()) || !verifyLocalSig(`${key}|${exp}`, c.req.query("sig"))) {
      throw new ApiError(403, "forbidden", "ไม่มีสิทธิ์ดูไฟล์นี้");
    }
  }
  try {
    const { body, type } = await readLocal(key);
    return c.body(new Uint8Array(body), 200, { "Content-Type": type, "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff" });
  } catch {
    throw new ApiError(404, "not_found", "ไม่พบไฟล์");
  }
});
