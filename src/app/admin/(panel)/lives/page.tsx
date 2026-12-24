import type { Metadata } from "next";
import { LivesAdminView } from "@/components/admin/lives/lives-view";

export const metadata: Metadata = { title: "ไลฟ์ขายของ" };

export default function Page() {
  return <LivesAdminView />;
}
