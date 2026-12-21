import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductsList } from "@/components/admin/products/products-list";

export const metadata: Metadata = { title: "สินค้า" };

export default function ProductsPage() {
  return (
    <Suspense>
      <ProductsList />
    </Suspense>
  );
}
