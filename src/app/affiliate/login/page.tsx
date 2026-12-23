import type { Metadata } from "next";
import { Suspense } from "react";
import { AffiliateLogin } from "@/components/affiliate/affiliate-auth";

export const metadata: Metadata = { title: "เข้าสู่ระบบ" };

export default function Page() {
  return (
    <Suspense>
      <AffiliateLogin />
    </Suspense>
  );
}
