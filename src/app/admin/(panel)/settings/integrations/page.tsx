import type { Metadata } from "next";
import { IntegrationsSettings } from "@/components/admin/settings/integrations/integrations-settings";

export const metadata: Metadata = { title: "การเชื่อมต่อ" };

export default function Page() {
  return <IntegrationsSettings />;
}
