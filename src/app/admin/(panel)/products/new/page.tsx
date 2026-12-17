import type { Metadata } from "next";
import { ProductEditor } from "@/components/admin/products/product-editor";

export const metadata: Metadata = { title: "เพิ่มสินค้า" };

export default function NewProductPage() {
  return <ProductEditor />;
}
