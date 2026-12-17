import type { Metadata } from "next";
import { SetupForm } from "@/components/admin/auth-form";

export const metadata: Metadata = { title: "ตั้งค่าร้านครั้งแรก", robots: { index: false } };

export default function SetupPage() {
  return <SetupForm />;
}
