import type { Metadata } from "next";
import { OverviewPage } from "@/components/affiliate/pages/overview-page";

export const metadata: Metadata = { title: "ภาพรวม" };

export default function Page() {
  return <OverviewPage />;
}
