import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginPanel } from "@/components/auth/login-panel";

export const metadata: Metadata = { title: "เข้าสู่ระบบ", robots: { index: false } };

export default function Page() {
  return (
    <Suspense>
      <LoginPanel />
    </Suspense>
  );
}
