import { randomBytes, randomUUID } from "node:crypto";
import { cols } from "../db";
import { ApiError, notFound } from "../errors";
import { z } from "../validate";
import { getSettings } from "./settings";
import type { LiveDoc } from "../types";

/** ชื่อฟิลด์ที่เจ้าของห้องแก้ได้ */
export const liveEditSchema = z.object({
  title: z.string().trim().min(1, "กรอกชื่อห้องไลฟ์").max(80),
  description: z.string().trim().max(300).default(""),
  sourceUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || /^https:\/\/[^\s]+$/.test(v), "ลิงก์ต้องขึ้นต้นด้วย https://"),
  basket: z
    .array(z.object({ sku: z.string().trim().min(1).max(60), qty: z.number().int().min(1).max(20) }))
    .max(30, "ปักได้สูงสุด 30 รายการ"),
  featuredSku: z.string().trim().max(60).optional(),
});
export type LiveEdit = z.infer<typeof liveEditSchema>;

export type Owner = { type: "admin" } | { type: "affiliate"; id: string; code: string; name: string };

export const newStreamKey = () => randomBytes(18).toString("hex");
const newId = () => randomUUID().replace(/-/g, "").slice(0, 8);

/** ลิงก์ที่ฝังได้: YouTube / Facebook / HLS (.m3u8) — ไม่รู้จัก = ไม่ฝัง */
export function resolvePlayback(
  live: Pick<LiveDoc, "sourceUrl" | "streamKey">,
  playbackBase: string,
): { type: "hls" | "iframe"; src: string } | null {
  const url = live.sourceUrl.trim();
  if (url) {
    let u: URL;
    try {
      u = new URL(url);
    } catch {
      return null;
    }
    const host = u.hostname.replace(/^www\.|^m\./, "");
    if (u.pathname.endsWith(".m3u8")) return { type: "hls", src: url };
    if (host === "youtu.be") return { type: "iframe", src: `https://www.youtube.com/embed/${u.pathname.slice(1)}?autoplay=1&playsinline=1` };
    if (host === "youtube.com") {
      const id = u.searchParams.get("v") ?? u.pathname.match(/^\/(?:live|embed|shorts)\/([\w-]+)/)?.[1];
      return id ? { type: "iframe", src: `https://www.youtube.com/embed/${id}?autoplay=1&playsinline=1` } : null;
    }
    if (host === "facebook.com" || host === "fb.watch") {
      return { type: "iframe", src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false&autoplay=true` };
    }
    return null;
  }
  const base = playbackBase.replace(/\/+$/, "");
  return base ? { type: "hls", src: `${base}/${live.streamKey}/index.m3u8` } : null;
}

/** สินค้าที่ขายอยู่ (มีสต็อก) สำหรับเลือกปัก */
export async function sellableProducts() {
  const { products, variants } = await cols();
  const [ps, vs] = await Promise.all([
    products.find({ active: true }).sort({ sort: 1 }).toArray(),
    variants.find({ active: true, stock: { $gt: 0 } }).sort({ sort: 1 }).toArray(),
  ]);
  return ps
    .map((p) => ({
      slug: p._id,
      name: p.name,
      image: p.images[0] ?? "",
      variants: vs
        .filter((v) => v.productId === p._id)
        .map((v) => ({ sku: v._id, color: v.color, pattern: v.pattern, size: v.size, price: v.price })),
    }))
    .filter((p) => p.variants.length);
}

/** ตะกร้าที่ปัก → บรรทัดพร้อมใส่ตะกร้าลูกค้า (ตัดรายการที่หมด/เลิกขาย) */
export async function basketLines(basket: LiveDoc["basket"]) {
  if (!basket.length) return [];
  const { variants, products } = await cols();
  const vs = await variants.find({ _id: { $in: basket.map((b) => b.sku) }, active: true, stock: { $gt: 0 } }).toArray();
  const ps = await products.find({ _id: { $in: vs.map((v) => v.productId) }, active: true }).toArray();
  return basket.flatMap((b) => {
    const v = vs.find((x) => x._id === b.sku);
    const p = v && ps.find((x) => x._id === v.productId);
    if (!v || !p) return [];
    return [{ sku: v._id, slug: p._id, name: p.name, image: p.images[0] ?? "", color: v.color, pattern: v.pattern, size: v.size, price: v.price, qty: Math.min(b.qty, v.stock), stock: v.stock }];
  });
}

/** รูปแบบที่ผู้ชมเห็น (ไม่มี streamKey) */
export async function publicLive(l: LiveDoc) {
  const settings = await getSettings();
  const lines = await basketLines(l.basket);
  return {
    id: l._id,
    title: l.title,
    description: l.description,
    hostName: l.hostName,
    ownerType: l.ownerType,
    refCode: l.refCode ?? null,
    status: l.status,
    startedAt: l.startedAt ?? null,
    endedAt: l.endedAt ?? null,
    playback: resolvePlayback(l, settings.live.playbackBase),
    featuredSku: l.featuredSku ?? null,
    lines,
    missing: l.basket.length - lines.length,
  };
}

/** รูปแบบสำหรับเจ้าของห้อง (มีข้อมูลต่อสตรีม) */
export async function ownerLive(l: LiveDoc) {
  const settings = await getSettings();
  return {
    id: l._id,
    title: l.title,
    description: l.description,
    status: l.status,
    sourceUrl: l.sourceUrl,
    basket: l.basket,
    featuredSku: l.featuredSku ?? null,
    streamKey: l.streamKey,
    ingestUrl: settings.live.ingestUrl,
    whipUrl: settings.live.whipBase ? `${settings.live.whipBase.replace(/\/+$/, "")}/${l.streamKey}/whip` : "",
    playback: resolvePlayback(l, settings.live.playbackBase),
    ownerType: l.ownerType,
    hostName: l.hostName,
    createdAt: l.createdAt,
    startedAt: l.startedAt ?? null,
    endedAt: l.endedAt ?? null,
  };
}

async function checkBasket(basket: LiveEdit["basket"]) {
  const { variants } = await cols();
  const skus = [...new Set(basket.map((b) => b.sku))];
  if (skus.length !== basket.length) throw new ApiError(400, "duplicate_sku", "มีสินค้ารายการเดียวกันซ้ำในตะกร้า");
  const found = await variants.countDocuments({ _id: { $in: skus }, active: true });
  if (found !== skus.length) throw new ApiError(400, "invalid_sku", "มีสินค้าที่ไม่พบหรือเลิกขายแล้ว");
}

/** ใครสร้างไลฟ์ได้ — ต้องเปิดระบบไลฟ์ (นายหน้าต้องได้รับอนุญาตด้วย) */
export async function assertCanHost(owner: Owner) {
  const s = await getSettings(true);
  if (!s.live.enabled) throw new ApiError(403, "live_disabled", "ระบบไลฟ์ยังไม่เปิดใช้งาน");
  if (owner.type === "affiliate" && !s.live.affiliateAllowed) {
    throw new ApiError(403, "live_affiliate_closed", "ร้านยังไม่เปิดให้นายหน้าไลฟ์");
  }
}

const ownerFilter = (o: Owner) => (o.type === "admin" ? { ownerType: "admin" as const } : { ownerType: "affiliate" as const, affiliateId: o.id });

export async function listOwn(o: Owner) {
  const { lives } = await cols();
  const list = await lives.find(ownerFilter(o)).sort({ createdAt: -1 }).limit(100).toArray();
  return Promise.all(list.map(ownerLive));
}

export async function findOwn(o: Owner, id: string) {
  const { lives } = await cols();
  const l = await lives.findOne({ _id: id, ...ownerFilter(o) });
  if (!l) throw notFound("ห้องไลฟ์");
  return l;
}

export async function createLive(o: Owner, input: LiveEdit, hostName: string) {
  await assertCanHost(o);
  await checkBasket(input.basket);
  const { lives } = await cols();
  const now = new Date();
  const doc: LiveDoc = {
    _id: newId(),
    title: input.title,
    description: input.description,
    ownerType: o.type,
    affiliateId: o.type === "affiliate" ? o.id : undefined,
    refCode: o.type === "affiliate" ? o.code : undefined,
    hostName,
    status: "idle",
    streamKey: newStreamKey(),
    sourceUrl: input.sourceUrl,
    basket: input.basket,
    featuredSku: input.featuredSku && input.basket.some((b) => b.sku === input.featuredSku) ? input.featuredSku : undefined,
    createdAt: now,
    updatedAt: now,
  };
  await lives.insertOne(doc);
  return doc;
}

export async function updateLive(o: Owner, id: string, input: LiveEdit) {
  const cur = await findOwn(o, id);
  await checkBasket(input.basket);
  const { lives } = await cols();
  const featured = input.featuredSku && input.basket.some((b) => b.sku === input.featuredSku) ? input.featuredSku : undefined;
  await lives.updateOne(
    { _id: cur._id },
    {
      $set: { title: input.title, description: input.description, sourceUrl: input.sourceUrl, basket: input.basket, updatedAt: new Date() },
      ...(featured ? {} : { $unset: { featuredSku: "" } }),
    },
  );
  if (featured) await lives.updateOne({ _id: cur._id }, { $set: { featuredSku: featured } });
  return findOwn(o, id);
}

export async function setStatus(o: Owner, id: string, status: "live" | "ended") {
  const cur = await findOwn(o, id);
  const { lives } = await cols();
  if (status === "live") {
    await assertCanHost(o);
    await lives.updateOne({ _id: cur._id }, { $set: { status: "live", startedAt: new Date(), updatedAt: new Date() }, $unset: { endedAt: "" } });
  } else {
    await lives.updateOne({ _id: cur._id }, { $set: { status: "ended", endedAt: new Date(), updatedAt: new Date() } });
  }
  return findOwn(o, id);
}

export async function removeLive(o: Owner, id: string) {
  const cur = await findOwn(o, id);
  if (cur.status === "live") throw new ApiError(409, "live_running", "จบไลฟ์ก่อนจึงจะลบได้");
  const { lives } = await cols();
  await lives.deleteOne({ _id: cur._id });
}

export async function resetKey(o: Owner, id: string) {
  const cur = await findOwn(o, id);
  const { lives } = await cols();
  await lives.updateOne({ _id: cur._id }, { $set: { streamKey: newStreamKey(), updatedAt: new Date() } });
  return findOwn(o, id);
}
