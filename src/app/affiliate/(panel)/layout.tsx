import { AffiliateShell } from "@/components/affiliate/affiliate-shell";

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return <AffiliateShell>{children}</AffiliateShell>;
}
