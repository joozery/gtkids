import { api } from "./api";

/** ย่อรูปก่อนอัปโหลด (ด้านยาวสุด maxSide px, JPEG/WebP) — ประหยัดเน็ตลูกค้าและพื้นที่เก็บ */
export async function compressImage(file: File, maxSide = 1600, quality = 0.85): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("กรุณาเลือกไฟล์รูปภาพ");
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const type = file.type === "image/png" && scale === 1 ? "image/png" : "image/jpeg";
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, type, quality));
  return blob && blob.size < file.size ? blob : file;
}

/** ขอ URL อัปโหลดจาก server แล้ว PUT ไฟล์ขึ้นตรงๆ */
export async function uploadImage<T extends { uploadUrl: string; key: string }>(
  file: File,
  presignPath: string,
  extra: Record<string, unknown> = {},
  maxSide?: number,
): Promise<T> {
  const blob = await compressImage(file, maxSide);
  const contentType = blob.type || file.type;
  const presign = await api<T>(presignPath, { body: { ...extra, contentType, size: blob.size } });
  const res = await fetch(presign.uploadUrl, { method: "PUT", headers: { "Content-Type": contentType }, body: blob });
  if (!res.ok) throw new Error("อัปโหลดไฟล์ไม่สำเร็จ กรุณาลองใหม่");
  return presign;
}
