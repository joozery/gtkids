import type { Metadata } from "next";
import { StoreSettings } from "@/components/admin/settings/sections/store-settings";

export const metadata: Metadata = { title: "เปิด–ปิดร้าน" };

export default function Page() {
  return <StoreSettings />;
}
