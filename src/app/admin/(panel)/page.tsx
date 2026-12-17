import type { Metadata } from "next";
import { DashboardView } from "@/components/admin/dashboard/dashboard-view";

export const metadata: Metadata = { title: "ภาพรวม" };

export default function AdminHome() {
  return <DashboardView />;
}
