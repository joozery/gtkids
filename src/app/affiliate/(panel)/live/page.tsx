import type { Metadata } from "next";
import { LivePage } from "@/components/affiliate/pages/live-page";

export const metadata: Metadata = { title: "ไลฟ์ขายของ" };

export default function Page() {
  return <LivePage />;
}
