import type { Metadata } from "next";
import { LinksPage } from "@/components/affiliate/pages/links-page";

export const metadata: Metadata = { title: "สร้างลิงก์ขาย" };

export default function Page() {
  return <LinksPage />;
}
