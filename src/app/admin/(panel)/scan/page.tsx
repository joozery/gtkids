import type { Metadata } from "next";
import { ScanView } from "@/components/admin/scan/scan-view";

export const metadata: Metadata = { title: "สแกน" };

export default function ScanPage() {
  return <ScanView />;
}
