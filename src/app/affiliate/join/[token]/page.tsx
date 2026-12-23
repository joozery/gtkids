import type { Metadata } from "next";
import { Suspense } from "react";
import { AffiliateJoin } from "@/components/affiliate/affiliate-auth";

export const metadata: Metadata = { title: "สมัครเป็นนายหน้า" };

// params เป็นข้อมูลที่รู้ตอนมีคำขอ — อ่านใน Suspense เพื่อให้ส่วนอื่นของหน้า prerender ได้
async function Join({ params }: { params: PageProps<"/affiliate/join/[token]">["params"] }) {
  const { token } = await params;
  return <AffiliateJoin token={token} />;
}

export default function Page({ params }: PageProps<"/affiliate/join/[token]">) {
  return (
    <Suspense>
      <Join params={params} />
    </Suspense>
  );
}
