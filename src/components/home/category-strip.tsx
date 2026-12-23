import Image from "next/image";
import { LayoutGrid } from "lucide-react";
import { getCategories } from "@/server/queries/catalog";
import { Stagger, StaggerLink } from "@/components/motion/reveal";
import styles from "./home.module.css";

export async function CategoryStrip() {
  const categories = await getCategories();
  return (
    <nav aria-label="หมวดหมู่สินค้า">
      <Stagger className={styles.categoryGrid} stagger={0.05}>
        {categories.map((c) => (
          <StaggerLink key={c.slug} href={`/products?category=${c.slug}`} className={styles.categoryTile}>
            <span className={styles.categoryIcon}>
              {c.image && <Image src={c.image.replace(/^\/images\/categories\/(tshirt|dress|set|jacket|pants|shorts|baby)\.png$/, "/images/categories/$1.webp")} alt="" width={80} height={80} />}
            </span>
            {c.name}
          </StaggerLink>
        ))}
        <StaggerLink href="/products" className={styles.categoryTile}>
          <span className={styles.categoryIcon}>
            <LayoutGrid size={32} className="brand-icon" aria-hidden />
          </span>
          ดูทั้งหมด
        </StaggerLink>
      </Stagger>
    </nav>
  );
}
