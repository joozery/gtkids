import { getProducts } from "@/server/queries/catalog";
import { SectionHeading } from "@/components/common/section-heading";
import { ProductGrid } from "@/components/product/product-grid";

export async function BestSellers() {
  const products = await getProducts();
  const list = (products.some((p) => p.bestSeller) ? products.filter((p) => p.bestSeller) : products).slice(0, 5);
  if (list.length === 0) return null;
  return (
    <>
      <SectionHeading title="สินค้าขายดี" subtitle="ยอดนิยมที่ลูกค้าชื่นชอบ" href="/products" />
      <ProductGrid products={list} columns={{ initial: "2", sm: "3", md: "5" }} />
    </>
  );
}
