import type { Metadata } from "next";
import { Suspense } from "react";
import { Container, Text } from "@radix-ui/themes";
import { OrderView } from "@/components/order/order-view";

export const metadata: Metadata = { title: "คำสั่งซื้อ", robots: { index: false } };

export function generateStaticParams() {
  return [{ orderNo: "GT000000000" }]; // shell เดียวสำหรับทุกออเดอร์ ข้อมูลโหลดฝั่ง client
}

export default async function OrderPage({ params }: PageProps<"/orders/[orderNo]">) {
  return (
    <>
      <Container size="4" px="4" py="6">
        <Suspense fallback={<Text color="gray">กำลังโหลด…</Text>}>
          <OrderLoader params={params} />
        </Suspense>
      </Container>
    </>
  );
}

async function OrderLoader({ params }: Pick<PageProps<"/orders/[orderNo]">, "params">) {
  const { orderNo } = await params;
  return <OrderView orderNo={orderNo} />;
}
