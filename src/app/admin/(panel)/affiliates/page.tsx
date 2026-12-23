import type { Metadata } from "next";
import { AffiliatesView } from "@/components/admin/affiliates/affiliates-view";

export const metadata: Metadata = { title: "นายหน้า" };

export default function Page() {
  return <AffiliatesView />;
}
