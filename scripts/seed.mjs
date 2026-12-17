// สร้างหมวดหมู่ + ค่าตั้งต้นของร้าน (+ สินค้าตัวอย่างด้วย --sample) ลง MongoDB ตาม .env.local
// ใช้: npm run seed   หรือ   npm run seed -- --sample
import { register } from "node:module";
register("./ts-resolve.mjs", import.meta.url);

const { ensureBaseData, seedSampleProducts } = await import("../src/server/services/seed.ts");
const { cols } = await import("../src/server/db.ts");

await ensureBaseData();
console.log("✓ หมวดหมู่ + ค่าตั้งต้นของร้าน");
if (process.argv.includes("--sample")) {
  const { products } = await cols();
  if ((await products.countDocuments()) > 0) console.log("- มีสินค้าอยู่แล้ว ข้ามสินค้าตัวอย่าง");
  else {
    await seedSampleProducts("seed");
    console.log("✓ สินค้าตัวอย่าง");
  }
}
const c = await cols();
console.log(`หมวดหมู่ ${await c.categories.countDocuments()} · สินค้า ${await c.products.countDocuments()} · SKU ${await c.variants.countDocuments()}`);
process.exit(0);
