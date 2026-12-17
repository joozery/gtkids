import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderLabel } from "@/components/admin/print/order-label";

export const metadata: Metadata = { title: "พิมพ์ใบปะหน้า", robots: { index: false } };

export default function PrintOrderPage() {
  return (
    <Suspense>
      <OrderLabel />
    </Suspense>
  );
}
