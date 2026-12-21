import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { ApiError } from "../errors";

/**
 * เข้ารหัสค่าลับก่อนเก็บลง MongoDB (AES-256-GCM)
 * key มาจาก SESSION_SECRET — ถ้าเปลี่ยน SESSION_SECRET ค่าที่เก็บไว้จะถอดไม่ได้ ต้องกรอกใหม่ในหลังบ้าน
 */
function key() {
  const secret = process.env.SESSION_SECRET;
  if (!secret) return null;
  return createHash("sha256").update(`gtkids:integrations:${secret}`).digest();
}

export const canEncrypt = () => key() !== null;

export function encryptSecret(plain: string) {
  const k = key();
  if (!k) throw new ApiError(500, "no_session_secret", "ต้องตั้ง SESSION_SECRET ใน .env ก่อน จึงจะบันทึกค่าลับได้");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", k, iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64"), cipher.getAuthTag().toString("base64"), enc.toString("base64")].join(".");
}

/** ถอดไม่ได้ (key เปลี่ยน/ข้อมูลเสีย) → undefined */
export function decryptSecret(payload: string): string | undefined {
  const k = key();
  const [v, iv, tag, enc] = payload.split(".");
  if (!k || v !== "v1" || !iv || !tag || !enc) return undefined;
  try {
    const d = createDecipheriv("aes-256-gcm", k, Buffer.from(iv, "base64"));
    d.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([d.update(Buffer.from(enc, "base64")), d.final()]).toString("utf8");
  } catch {
    return undefined;
  }
}
