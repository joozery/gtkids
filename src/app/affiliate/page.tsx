import type { Metadata } from "next";
import { AffiliateDashboard } from "@/components/affiliate/affiliate-dashboard";

export const metadata: Metadata = { title: "แดชบอร์ด" };

export default function Page() {
  return <AffiliateDashboard />;
}
