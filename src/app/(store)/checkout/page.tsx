import type { Metadata } from "next";
import { Container } from "@radix-ui/themes";
import { PageBanner } from "@/components/common/page-banner";
import { CheckoutForm } from "@/components/checkout/checkout-form";

export const metadata: Metadata = { title: "สั่งซื้อสินค้า", robots: { index: false } };

export default function CheckoutPage() {
  return (
    <>
      <PageBanner title="สั่งซื้อสินค้า" subtitle="กรอกข้อมูลจัดส่งและเลือกวิธีชำระเงิน" />
      <Container size="4" px="4" py="5">
        <CheckoutForm />
      </Container>
    </>
  );
}
