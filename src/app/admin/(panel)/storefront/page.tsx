import type { Metadata } from "next";
import { StorefrontSettings } from "@/components/admin/settings/sections/storefront-settings";

export const metadata: Metadata = { title: "ปรับแต่งหน้าร้าน" };

export default function Page() {
  return (
    <div style={{ maxWidth: 880 }}>
      <StorefrontSettings />
    </div>
  );
}
