import type { Metadata } from "next";
import { ApiSettings } from "@/components/admin/settings/sections/api-settings";

export const metadata: Metadata = { title: "API สต็อก" };

export default function Page() {
  return <ApiSettings />;
}
