import type { Metadata } from "next";
import { OrdersSettings } from "@/components/admin/settings/sections/orders-settings";

export const metadata: Metadata = { title: "การสั่งซื้อและจัดส่ง" };

export default function Page() {
  return <OrdersSettings />;
}
