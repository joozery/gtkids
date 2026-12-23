import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@radix-ui/themes";
import { TrackForm } from "@/components/order/track-form";

export const metadata: Metadata = { title: "ติดตามพัสดุ" };

export default function TrackPage() {
  return (
    <>
      <Container size="4" px="4" py="6">
        <Suspense>
          <TrackForm />
        </Suspense>
      </Container>
    </>
  );
}
