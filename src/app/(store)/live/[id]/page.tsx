import type { Metadata } from "next";
import { Suspense } from "react";
import { Container, Text } from "@radix-ui/themes";
import { LiveRoom } from "@/components/live/live-room";

export const metadata: Metadata = { title: "ไลฟ์ขายของ", robots: { index: false } };

export function generateStaticParams() {
  return [{ id: "00000000" }]; // shell เดียว ข้อมูลโหลดฝั่ง client
}

export default function Page({ params }: PageProps<"/live/[id]">) {
  return (
    <Suspense fallback={<Container px="4" py="6"><Text color="gray">กำลังโหลด…</Text></Container>}>
      <Room params={params} />
    </Suspense>
  );
}

async function Room({ params }: Pick<PageProps<"/live/[id]">, "params">) {
  const { id } = await params;
  return <LiveRoom id={id} />;
}
