import type { Metadata } from "next";
import { Suspense } from "react";
import { SkuLabels } from "@/components/admin/print/sku-labels";

export const metadata: Metadata = { title: "พิมพ์ป้าย SKU", robots: { index: false } };

export default function PrintLabelsPage() {
  return (
    <Suspense>
      <SkuLabels />
    </Suspense>
  );
}
