import "server-only";
import { cols } from "../db";
import { ApiError } from "../errors";
import type { StockReason, VariantDoc } from "../types";
import { notifyLine } from "./line";

type Ctx = { reason: StockReason; ref?: string; note?: string; by?: string };
export type StockLine = { sku: string; qty: number };

/** รวมรายการ SKU ซ้ำกันให้เหลือบรรทัดเดียว */
export function mergeLines(lines: StockLine[]): StockLine[] {
  const map = new Map<string, number>();
  for (const l of lines) map.set(l.sku, (map.get(l.sku) ?? 0) + l.qty);
  return [...map].map(([sku, qty]) => ({ sku, qty }));
}

async function logMovement(sku: string, delta: number, after: number, ctx: Ctx) {
  const { movements } = await cols();
  await movements.insertOne({ sku, delta, after, ...ctx, at: new Date() });
}

function checkLowStock(before: number, v: Pick<VariantDoc, "_id" | "stock" | "lowStock">) {
  // แจ้งครั้งเดียวตอนข้ามเส้นเกณฑ์ ไม่แจ้งซ้ำทุกออเดอร์
  if (before > v.lowStock && v.stock <= v.lowStock) {
    notifyLine(
      v.stock <= 0
        ? `⚠️ สินค้าหมดสต็อก\nSKU: ${v._id}`
        : `⚠️ สินค้าใกล้หมด\nSKU: ${v._id}\nคงเหลือ ${v.stock} ชิ้น`,
    );
  }
}

/** เพิ่ม/ลดสต็อกแบบ atomic — ลดได้เฉพาะเมื่อของพอ */
export async function adjustStock(sku: string, delta: number, ctx: Ctx) {
  if (!Number.isInteger(delta) || delta === 0) throw new ApiError(400, "bad_delta", "จำนวนต้องเป็นจำนวนเต็มที่ไม่ใช่ 0");
  const { variants } = await cols();
  const filter = delta < 0 ? { _id: sku, stock: { $gte: -delta } } : { _id: sku };
  const doc = await variants.findOneAndUpdate(
    filter,
    { $inc: { stock: delta }, $set: { updatedAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!doc) {
    const exists = await variants.findOne({ _id: sku }, { projection: { stock: 1 } });
    if (!exists) throw new ApiError(404, "sku_not_found", `ไม่พบ SKU ${sku}`);
    throw new ApiError(409, "insufficient_stock", `สต็อก ${sku} ไม่พอ (คงเหลือ ${exists.stock})`, { sku, stock: exists.stock });
  }
  await logMovement(sku, delta, doc.stock, ctx);
  checkLowStock(doc.stock - delta, doc);
  return doc;
}

/** ตั้งค่าสต็อกเป็นค่าที่กำหนด (ใช้ compare-and-set กันชนกับออเดอร์ที่เข้ามาพร้อมกัน) */
export async function setStock(sku: string, value: number, ctx: Ctx) {
  if (!Number.isInteger(value) || value < 0) throw new ApiError(400, "bad_value", "สต็อกต้องเป็นจำนวนเต็ม 0 ขึ้นไป");
  const { variants } = await cols();
  for (let attempt = 0; attempt < 5; attempt++) {
    const cur = await variants.findOne({ _id: sku });
    if (!cur) throw new ApiError(404, "sku_not_found", `ไม่พบ SKU ${sku}`);
    if (cur.stock === value) return cur;
    const res = await variants.findOneAndUpdate(
      { _id: sku, stock: cur.stock },
      { $set: { stock: value, updatedAt: new Date() } },
      { returnDocument: "after" },
    );
    if (res) {
      await logMovement(sku, value - cur.stock, value, ctx);
      checkLowStock(cur.stock, res);
      return res;
    }
  }
  throw new ApiError(409, "conflict", "สต็อกมีการเปลี่ยนแปลงพร้อมกัน กรุณาลองใหม่");
}

/**
 * จองสต็อกให้ทุกรายการ — ถ้ารายการไหนไม่พอ จะคืนรายการที่ตัดไปแล้ว (compensation)
 * เพราะ MongoDB standalone ไม่มี multi-document transaction
 */
export async function reserveStock(lines: StockLine[], ctx: Ctx) {
  const done: StockLine[] = [];
  try {
    for (const l of mergeLines(lines)) {
      await adjustStock(l.sku, -l.qty, ctx);
      done.push(l);
    }
  } catch (e) {
    await releaseStock(done, { ...ctx, reason: "cancel", note: "rollback" });
    throw e;
  }
}

export async function releaseStock(lines: StockLine[], ctx: Ctx) {
  for (const l of mergeLines(lines)) {
    try {
      await adjustStock(l.sku, l.qty, ctx);
    } catch (e) {
      console.error("[stock] release failed", l, e);
    }
  }
}
