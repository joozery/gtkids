import type { Metadata } from "next";
import { AccountView } from "@/components/auth/account-view";

export const metadata: Metadata = { title: "บัญชีของฉัน", robots: { index: false } };

export default function Page() {
  return <AccountView />;
}
