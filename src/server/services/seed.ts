import "server-only";
import { cols } from "../db";
import type { CategoryDoc } from "../types";
import { defaultSettings } from "./settings";
import { saveProduct, type ProductInput } from "./catalog";

const categories: Omit<CategoryDoc, "sort">[] = [
  { _id: "tshirt", name: "เสื้อยืด", image: "/images/categories/tshirt.png" },
  { _id: "dress", name: "เดรส", image: "/images/categories/dress.png" },
  { _id: "set", name: "ชุดเซ็ต", image: "/images/categories/set.png" },
  { _id: "jacket", name: "แจ็คเก็ต", image: "/images/categories/jacket.png" },
  { _id: "pants", name: "กางเกง", image: "/images/categories/pants.png" },
  { _id: "shorts", name: "กางเกงขาสั้น", image: "/images/categories/shorts.png" },
  { _id: "baby", name: "ชุดเด็กเล็ก", image: "/images/categories/baby.png" },
];

/** สร้างหมวดหมู่ + การตั้งค่าเริ่มต้น (ทำทุกครั้งที่ setup, ไม่เขียนทับของเดิม) */
export async function ensureBaseData() {
  const c = await cols();
  await Promise.all(
    categories.map((cat, i) => c.categories.updateOne({ _id: cat._id }, { $setOnInsert: { ...cat, sort: i } }, { upsert: true })),
  );
  await c.settings.updateOne({ _id: "store" }, { $setOnInsert: { ...defaultSettings, updatedAt: new Date() } }, { upsert: true });
}

const v = (color: string, sizes: string[], price: number, compareAt: number, stock: number[], pattern?: string) =>
  sizes.map((size, i) => ({ color, pattern, size, price, compareAt, stock: stock[i] ?? 10, active: true }));

const sampleProducts: ProductInput[] = [
  {
    slug: "striped-bear-tee",
    name: "เสื้อยืดลายทาง น้องหมีน้อย",
    category: "tshirt",
    images: ["/images/products/striped-tee.png"],
    badge: "ขายดี",
    bestSeller: true,
    active: true,
    description: "เสื้อยืดคอกลมลายทางสีกรมท่า ปักน้องหมีที่หน้าอก ผ้าคอตตอนนุ่ม ระบายอากาศดี ใส่สบายทั้งวัน",
    variants: [
      ...v("กรมท่า", ["90", "100", "110", "120", "130"], 199, 299, [12, 15, 3, 8, 6], "ลายทาง"),
      ...v("แดง", ["100", "110", "120"], 199, 299, [5, 7, 0], "ลายทาง"),
    ],
  },
  {
    slug: "bow-dress",
    name: "เดรสโบว์สุดน่ารัก",
    category: "dress",
    images: ["/images/products/bow-dress.png"],
    badge: "แนะนำ",
    bestSeller: true,
    active: true,
    description: "เดรสแขนตุ๊กตาสีครีม แต่งโบว์ที่เอว กระโปรงบานพลิ้ว เหมาะทั้งใส่เที่ยวและงานพิเศษ",
    variants: v("ครีม", ["90", "100", "110", "120"], 299, 399, [8, 10, 4, 2]),
  },
  {
    slug: "gt-sport-set",
    name: "เซ็ตกีฬาเด็ก GT",
    category: "set",
    images: ["/images/products/gt-sport-set.png"],
    bestSeller: true,
    active: true,
    description: "ชุดเซ็ตเสื้อและกางเกงขาสั้นสไตล์สปอร์ต สกรีนโลโก้ GT ผ้ายืดหยุ่น ซับเหงื่อดี เหมาะกับเด็กที่ชอบวิ่งเล่น",
    variants: v("กรมท่า", ["100", "110", "120", "130", "140"], 349, 499, [6, 9, 9, 5, 3]),
  },
  {
    slug: "bear-hoodie-set",
    name: "ชุดเซ็ตหมีน้อย อบอุ่น",
    category: "jacket",
    images: ["/images/products/bear-hoodie.png"],
    badge: "ใหม่",
    bestSeller: true,
    active: true,
    description: "แจ็คเก็ตฮู้ดหูหมี ซิปหน้า ผ้าสำลีด้านในนุ่มอุ่น เหมาะกับอากาศเย็นและห้องแอร์",
    variants: v("น้ำตาลอ่อน", ["90", "100", "110", "120"], 349, 499, [4, 6, 6, 4]),
  },
  {
    slug: "polo-shirt",
    name: "เสื้อโปโลเด็กสุดเท่",
    category: "tshirt",
    images: ["/images/products/polo-shirt.png"],
    bestSeller: true,
    active: true,
    description: "เสื้อโปโลสีขาว ปกและขอบแขนสีกรมท่า ปักน้องหมีที่อก ดูเรียบร้อย ใส่ได้ทุกโอกาส",
    variants: v("ขาว", ["100", "110", "120", "130", "140"], 259, 399, [10, 10, 8, 7, 5]),
  },
];

export async function seedSampleProducts(by: string) {
  const { products } = await cols();
  for (const p of sampleProducts) {
    if (await products.findOne({ _id: p.slug })) continue;
    await saveProduct(p, { isNew: true, by });
  }
}
