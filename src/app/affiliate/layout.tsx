import type { Metadata } from "next";

export const metadata: Metadata = { title: { default: "นายหน้า GT Kids", template: "%s | นายหน้า GT Kids" }, robots: { index: false, follow: false } };

export default function AffiliateLayout({ children }: LayoutProps<"/affiliate">) {
  return children;
}
