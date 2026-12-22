import Image from "next/image";
import NextLink from "next/link";
import { Tabs } from "@radix-ui/themes";
import { ArrowRight } from "lucide-react";
import { getCategories, getProducts } from "@/server/queries/catalog";
import { SectionHeading } from "@/components/common/section-heading";
import { ProductGrid } from "@/components/product/product-grid";
import styles from "./home.module.css";

const PER_CATEGORY = 10;

/** แท็บหมวดหมู่ + สินค้าในหมวด — แสดงเฉพาะหมวดที่มีสินค้า (ทุกแท็บ render ฝั่ง server แล้ว สลับแท็บไม่ต้องโหลดใหม่) */
export async function ShopByCategory() {
  const [categories, products] = await Promise.all([getCategories(), getProducts()]);
  const groups = categories
    .map((c) => ({ ...c, products: products.filter((p) => p.category === c.slug) }))
    .filter((g) => g.products.length > 0);
  if (groups.length === 0) return null;

  return (
    <section aria-label="เลือกซื้อตามหมวดหมู่">
      <SectionHeading title="เลือกซื้อตามหมวดหมู่" subtitle="หาชุดที่ใช่ให้น้องได้ง่ายขึ้น" />
      <Tabs.Root defaultValue={groups[0].slug}>
        <Tabs.List className={styles.catTabs} aria-label="หมวดหมู่สินค้า">
          {groups.map((g) => (
            <Tabs.Trigger key={g.slug} value={g.slug} className={styles.catTab}>
              {g.image && (
                <Image
                  src={g.image.replace(/^\/images\/categories\/(tshirt|dress|set|jacket|pants|shorts|baby)\.png$/, "/images/categories/$1.webp")}
                  alt=""
                  width={28}
                  height={28}
                />
              )}
              {g.name}
              <span className={styles.catCount}>{g.products.length}</span>
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        {groups.map((g) => (
          <Tabs.Content key={g.slug} value={g.slug} className={styles.catPanel}>
            <ProductGrid products={g.products.slice(0, PER_CATEGORY)} columns={{ initial: "2", sm: "3", md: "5" }} />
            <NextLink href={`/products?category=${g.slug}`} className={styles.catMore}>
              ดู{g.name}ทั้งหมด {g.products.length} รายการ <ArrowRight size={16} aria-hidden />
            </NextLink>
          </Tabs.Content>
        ))}
      </Tabs.Root>
    </section>
  );
}
