import type { Metadata } from "next";
import { FaqSettings } from "@/components/admin/settings/sections/faq-settings";

export const metadata: Metadata = { title: "คำถามที่พบบ่อย" };

export default function Page() {
  return (
    <div style={{ maxWidth: 880 }}>
      <FaqSettings />
    </div>
  );
}
