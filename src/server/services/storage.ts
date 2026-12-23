import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { ApiError } from "../errors";

/**
 * ไฟล์ทั้งหมดเก็บใน Cloudflare R2:
 *  - products/…  รูปสินค้า (สาธารณะ ผ่าน R2_PUBLIC_URL)
 *  - slips/…     สลิปโอนเงิน (ส่วนตัว — เปิดดูได้เฉพาะแอดมินผ่าน signed URL อายุสั้น)
 *  - chat/…      รูป/ไฟล์ที่ร้านส่งในแชท (สาธารณะแบบเดาชื่อไม่ได้ — LINE/IG ต้องดึงจาก URL)
 * ถ้ายังไม่ได้ตั้งค่า R2 (ตอนพัฒนา) จะเก็บไว้ในโฟลเดอร์ .uploads/ ของโปรเจคแทน
 */
export type UploadKind = "product" | "slip";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

const r2 = {
  accountId: process.env.R2_ACCOUNT_ID,
  accessKeyId: process.env.R2_ACCESS_KEY_ID,
  secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
  bucket: process.env.R2_BUCKET,
  privateBucket: process.env.R2_PRIVATE_BUCKET || process.env.R2_BUCKET,
  publicUrl: process.env.R2_PUBLIC_URL?.replace(/\/$/, ""),
};

export const isR2Configured = () => Boolean(r2.accountId && r2.accessKeyId && r2.secretAccessKey && r2.bucket && r2.publicUrl);

let client: S3Client | undefined;
function s3() {
  client ??= new S3Client({
    region: "auto",
    endpoint: `https://${r2.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: r2.accessKeyId!, secretAccessKey: r2.secretAccessKey! },
  });
  return client;
}

const bucketFor = (key: string) => (key.startsWith("slips/") ? r2.privateBucket! : r2.bucket!);

export function validateUpload(contentType: string, size: number) {
  if (!ALLOWED_TYPES.includes(contentType)) throw new ApiError(400, "bad_type", "รองรับเฉพาะไฟล์รูป JPG, PNG, WEBP");
  if (!Number.isFinite(size) || size <= 0 || size > MAX_BYTES) throw new ApiError(400, "too_large", "ไฟล์ต้องมีขนาดไม่เกิน 5MB");
}

export function newKey(kind: UploadKind, contentType: string, prefix = "") {
  const id = randomBytes(16).toString("hex");
  const folder = kind === "slip" ? "slips" : "products";
  return `${folder}/${prefix ? `${prefix}/` : ""}${id}.${EXT[contentType]}`;
}

/** URL สำหรับให้เบราว์เซอร์ PUT ไฟล์ขึ้นไปตรงๆ (ไม่ผ่าน server เรา) */
export async function presignUpload(key: string, contentType: string, size: number) {
  validateUpload(contentType, size);
  if (isR2Configured()) {
    const uploadUrl = await getSignedUrl(
      s3(),
      new PutObjectCommand({ Bucket: bucketFor(key), Key: key, ContentType: contentType, ContentLength: size }),
      { expiresIn: 300 },
    );
    return { uploadUrl, key, publicUrl: publicUrl(key) };
  }
  return { uploadUrl: `/api/uploads/local/${key}?sig=${localSig(key)}`, key, publicUrl: publicUrl(key) };
}

/** URL สาธารณะ (เฉพาะรูปสินค้า) */
export function publicUrl(key: string) {
  if (key.startsWith("slips/")) return undefined;
  return isR2Configured() ? `${r2.publicUrl}/${key}` : `/api/uploads/local/${key}`;
}

/** อ่านไฟล์สลิปฝั่ง server (ส่งไปตรวจกับ Slip2Go) */
export async function readSlipFile(key: string): Promise<{ body: Buffer; type: string }> {
  if (!isR2Configured()) return readLocal(key);
  const res = await s3().send(new GetObjectCommand({ Bucket: bucketFor(key), Key: key }));
  return { body: Buffer.from(await res.Body!.transformToByteArray()), type: res.ContentType ?? "image/jpeg" };
}

/** URL ชั่วคราวสำหรับแอดมินเปิดดูสลิป */
export async function privateUrl(key: string) {
  if (isR2Configured()) {
    return getSignedUrl(s3(), new GetObjectCommand({ Bucket: bucketFor(key), Key: key }), { expiresIn: 300 });
  }
  const exp = Date.now() + 300_000;
  return `/api/uploads/local/${key}?exp=${exp}&sig=${localSig(`${key}|${exp}`)}`;
}

/* ---------- ไฟล์แนบในแชท (server อัปโหลดเอง) ---------- */

export const CHAT_IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png" };
export const CHAT_FILE_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "text/plain": "txt",
  "text/csv": "csv",
  "application/zip": "zip",
};
export const CHAT_MAX_BYTES = 10 * 1024 * 1024;
const LOCAL_TYPES: Record<string, string> = { ...EXT, ...CHAT_IMAGE_TYPES, ...CHAT_FILE_TYPES };

export function chatExt(contentType: string) {
  return CHAT_IMAGE_TYPES[contentType] ?? CHAT_FILE_TYPES[contentType];
}

/**
 * เก็บไฟล์แนบแชท แล้วคืน URL
 *  - url: ใช้แสดงในหลังบ้าน (local = path ในเว็บเรา)
 *  - publicUrl: URL เต็มที่ LINE/Meta ดึงได้ (R2 หรือ origin ของเว็บ) — ใช้ได้จริงต่อเมื่อเป็น https สาธารณะ
 */
export async function saveChatFile(data: ArrayBuffer, contentType: string, origin: string) {
  const ext = chatExt(contentType);
  if (!ext) throw new ApiError(400, "bad_type", "ไฟล์ประเภทนี้ยังไม่รองรับ");
  if (data.byteLength <= 0 || data.byteLength > CHAT_MAX_BYTES) throw new ApiError(400, "too_large", "ไฟล์ต้องมีขนาดไม่เกิน 10MB");
  const key = `chat/${randomBytes(16).toString("hex")}.${ext}`;
  if (isR2Configured()) {
    await s3().send(new PutObjectCommand({ Bucket: r2.bucket!, Key: key, Body: new Uint8Array(data), ContentType: contentType }));
    const url = `${r2.publicUrl}/${key}`;
    return { key, url, publicUrl: url };
  }
  const file = safeLocalPath(key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, Buffer.from(data));
  const url = `/api/uploads/local/${key}`;
  return { key, url, publicUrl: `${origin.replace(/\/$/, "")}${url}` };
}

/** ตัวอย่าง URL สาธารณะของไฟล์แชท (เช็คก่อนเก็บไฟล์ว่า LINE/IG จะดึงได้ไหม) */
export function chatPublicBase(origin: string) {
  return isR2Configured() ? `${r2.publicUrl}/chat/` : `${origin.replace(/\/$/, "")}/api/uploads/local/chat/`;
}

/** URL ที่บริการภายนอก (LINE/Meta) ดึงได้: https และไม่ใช่เครื่องในวง LAN/localhost */
export function isReachableUrl(url: string) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !/^(localhost|127\.|10\.|192\.168\.|\[::1\])/.test(u.hostname) && !u.hostname.endsWith(".localhost");
  } catch {
    return false;
  }
}

/* ---------- local fallback (ตอนยังไม่ได้ตั้งค่า R2) ---------- */

const LOCAL_DIR = path.join(process.cwd(), ".uploads");
const localSecret = process.env.SESSION_SECRET || (globalThis as { __gtLocalSecret?: string }).__gtLocalSecret || ((globalThis as { __gtLocalSecret?: string }).__gtLocalSecret = randomBytes(32).toString("hex"));

function localSig(value: string) {
  return createHmac("sha256", localSecret).update(value).digest("base64url");
}

export function verifyLocalSig(value: string, sig: string | undefined) {
  if (!sig) return false;
  const a = Buffer.from(localSig(value));
  const b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
}

function safeLocalPath(key: string) {
  if (!/^(products|slips|chat)\/[\w/-]+\.(jpg|png|webp|pdf|docx?|xlsx?|txt|csv|zip)$/.test(key) || key.includes("..")) {
    throw new ApiError(400, "bad_key", "invalid key");
  }
  return path.join(LOCAL_DIR, key);
}

export async function writeLocal(key: string, data: ArrayBuffer, contentType: string) {
  validateUpload(contentType, data.byteLength);
  const file = safeLocalPath(key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, Buffer.from(data));
}

export async function readLocal(key: string) {
  const file = safeLocalPath(key);
  const ext = key.split(".").pop()!;
  const type = Object.entries(LOCAL_TYPES).find(([, e]) => e === ext)?.[0] ?? "application/octet-stream";
  return { body: await readFile(file), type };
}
