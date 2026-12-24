import type { Metadata } from "next";
import { LiveList } from "@/components/live/live-list";

export const metadata: Metadata = { title: "ไลฟ์ขายของ" };

export default function LivePage() {
  return <LiveList />;
}
