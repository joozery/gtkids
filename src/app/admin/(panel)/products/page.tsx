import type { Metadata } from "next";
import { ProductsList } from "@/components/admin/products/products-list";

export const metadata: Metadata = { title: "สินค้า" };

export default function ProductsPage() {
  return <ProductsList />;
}
