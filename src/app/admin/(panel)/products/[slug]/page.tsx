import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductEditorRoute } from "@/components/admin/products/product-editor-route";

export const metadata: Metadata = { title: "แก้ไขสินค้า" };

export default function EditProductPage() {
  return (
    <Suspense>
      <ProductEditorRoute />
    </Suspense>
  );
}
