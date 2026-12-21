import type { Metadata } from "next";
import { PaymentSettings } from "@/components/admin/settings/sections/payment-settings";

export const metadata: Metadata = { title: "การชำระเงิน" };

export default function Page() {
  return <PaymentSettings />;
}
