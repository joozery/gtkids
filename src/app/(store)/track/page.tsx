import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@radix-ui/themes";
import { PageBanner } from "@/components/common/page-banner";
import { TrackForm } from "@/components/order/track-form";

export const metadata: Metadata = { title: "ติดตามพัสดุ" };

export default function TrackPage() {
  return (
    <>
      <PageBanner title="ติดตามพัสดุ" subtitle="เช็คสถานะคำสั่งซื้อและเลขพัสดุได้ตลอดเวลา" />
      <Container size="2" px="4" py="6">
        <Suspense>
          <TrackForm />
        </Suspense>
      </Container>
    </>
  );
}
