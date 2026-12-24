import type { Metadata } from "next";
import { OrdersPage } from "@/components/affiliate/pages/orders-page";

export const metadata: Metadata = { title: "ออเดอร์และค่าคอม" };

export default function Page() {
  return <OrdersPage />;
}
