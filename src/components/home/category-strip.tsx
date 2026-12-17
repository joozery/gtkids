import Image from "next/image";
import NextLink from "next/link";
import { LayoutGrid } from "lucide-react";
import { getCategories } from "@/server/queries/catalog";
import styles from "./home.module.css";

export async function CategoryStrip() {
  const categories = await getCategories();
  return (
    <nav aria-label="หมวดหมู่สินค้า">
      <div className={styles.categoryGrid}>
        {categories.map((c) => (
          <NextLink key={c.slug} href={`/products?category=${c.slug}`} className={styles.categoryTile}>
            <span className={styles.categoryIcon}>
              {c.image && <Image src={c.image.replace(/^\/images\/categories\/(tshirt|dress|set|jacket|pants|shorts|baby)\.png$/, "/images/categories/$1.webp")} alt="" width={80} height={80} />}
            </span>
            {c.name}
          </NextLink>
        ))}
        <NextLink href="/products" className={styles.categoryTile}>
          <span className={styles.categoryIcon}>
            <LayoutGrid size={32} className="brand-icon" aria-hidden />
          </span>
          ดูทั้งหมด
        </NextLink>
      </div>
    </nav>
  );
}
