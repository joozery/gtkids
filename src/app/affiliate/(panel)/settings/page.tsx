import type { Metadata } from "next";
import { SettingsPage } from "@/components/affiliate/pages/settings-page";

export const metadata: Metadata = { title: "บัญชีรับค่าคอม" };

export default function Page() {
  return <SettingsPage />;
}
