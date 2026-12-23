import type { Metadata } from "next";
import { SizesSettings } from "@/components/admin/settings/sections/sizes-settings";

export const metadata: Metadata = { title: "ตารางไซส์" };

export default function Page() {
  return (
    <div style={{ maxWidth: 880 }}>
      <SizesSettings />
    </div>
  );
}
