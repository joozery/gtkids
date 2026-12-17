import type { Metadata } from "next";
import { Suspense } from "react";
import { Callout, Container, Flex } from "@radix-ui/themes";
import { PackageSearch } from "lucide-react";
import { isSortKey, queryProducts, type ProductQuery } from "@/lib/product-query";
import { getCategories, getProducts } from "@/server/queries/catalog";
import { PageBanner } from "@/components/common/page-banner";
import { ProductFilters } from "@/components/product/product-filters";
import { ProductGrid } from "@/components/product/product-grid";
import { ProductGridSkeleton } from "@/components/product/product-grid-skeleton";

export const metadata: Metadata = { title: "สินค้าทั้งหมด" };

export default function ProductsPage({ searchParams }: PageProps<"/products">) {
  return (
    <>
      <PageBanner title="สินค้าทั้งหมด" subtitle="เลือกชุดที่ใช่ให้น้องได้เลย" />
      <Container size="4" px="4" py="5">
        {/* Banner is part of the static shell; results stream in per request */}
        <Suspense fallback={<ProductGridSkeleton />}>
          <ProductResults searchParams={searchParams} />
        </Suspense>
      </Container>
    </>
  );
}

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function ProductResults({ searchParams }: Pick<PageProps<"/products">, "searchParams">) {
  const sp = await searchParams;
  const sort = first(sp.sort);
  const query: ProductQuery = {
    category: first(sp.category) || undefined,
    q: first(sp.q)?.trim() || undefined,
    sort: isSortKey(sort) ? sort : "recommended",
  };
  const [products, categories] = await Promise.all([getProducts(), getCategories()]);
  const list = queryProducts(products, query);

  return (
    <Flex direction="column" gap="4">
      <ProductFilters query={query} total={list.length} categories={categories} />
      {list.length > 0 ? (
        <ProductGrid products={list} />
      ) : (
        <Callout.Root color="gray" variant="surface">
          <Callout.Icon>
            <PackageSearch size={16} />
          </Callout.Icon>
          <Callout.Text>ยังไม่มีสินค้าที่ตรงกับเงื่อนไขนี้</Callout.Text>
        </Callout.Root>
      )}
    </Flex>
  );
}
