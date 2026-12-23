import type { Metadata } from "next";
import { Suspense } from "react";
import { AffiliateJoin } from "@/components/affiliate/affiliate-auth";

export const metadata: Metadata = { title: "สมัครเป็นนายหน้า" };

export default async function Page({ params }: PageProps<"/affiliate/join/[token]">) {
  const { token } = await params;
  return (
    <Suspense>
      <AffiliateJoin token={token} />
    </Suspense>
  );
}
