import type { Metadata } from "next";
import { SettingsForm } from "@/components/admin/settings/settings-form";

export const metadata: Metadata = { title: "ตั้งค่าร้าน" };

export default function SettingsPage() {
  return <SettingsForm />;
}
