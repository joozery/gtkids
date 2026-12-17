import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Box, Container } from "@radix-ui/themes";
import { getCategories, getProduct, getProducts } from "@/server/queries/catalog";
import { ProductBreadcrumb } from "@/components/product/product-breadcrumb";
import { ProductDetail } from "@/components/product/product-detail";
import { ProductGrid } from "@/components/product/product-grid";
import { SectionHeading } from "@/components/common/section-heading";

const PLACEHOLDER = "__none__";

export async function generateStaticParams() {
  const products = await getProducts();
  // ฐานข้อมูลยังว่างตอน build → ต้องมีอย่างน้อย 1 param (กฎของ Cache Components)
  return products.length ? products.map((p) => ({ slug: p.slug })) : [{ slug: PLACEHOLDER }];
}

export async function generateMetadata({ params }: PageProps<"/products/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);
  return product
    ? { title: product.name, description: product.description.slice(0, 160), openGraph: { images: product.images.slice(0, 1) } }
    : { title: "ไม่พบสินค้า" };
}

export default async function ProductPage({ params }: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const product = slug === PLACEHOLDER ? null : await getProduct(slug);
  if (!product) notFound();

  const [categories, products] = await Promise.all([getCategories(), getProducts()]);
  const related = [
    ...products.filter((p) => p.slug !== slug && p.category === product.category),
    ...products.filter((p) => p.slug !== slug && p.category !== product.category),
  ].slice(0, 5);

  return (
    <Container size="4" px="4" py="5">
      <ProductBreadcrumb category={categories.find((c) => c.slug === product.category)} />
      <ProductDetail product={product} />
      {related.length > 0 && (
        <Box mt="8">
          <SectionHeading title="สินค้าที่คุณอาจชอบ" href="/products" />
          <ProductGrid products={related} columns={{ initial: "2", sm: "3", md: "5" }} />
        </Box>
      )}
    </Container>
  );
}
