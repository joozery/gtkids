import type { Metadata } from "next";
import { Suspense } from "react";
import { OrderDetail } from "@/components/admin/orders/order-detail";

export const metadata: Metadata = { title: "รายละเอียดออเดอร์" };

export default function OrderDetailPage() {
  return (
    <Suspense>
      <OrderDetail />
    </Suspense>
  );
}
