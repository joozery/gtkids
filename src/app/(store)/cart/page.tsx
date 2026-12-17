import type { Metadata } from "next";
import { Container } from "@radix-ui/themes";
import { PageBanner } from "@/components/common/page-banner";
import { CartView } from "@/components/cart/cart-view";

export const metadata: Metadata = { title: "ตะกร้าสินค้า" };

export default function CartPage() {
  return (
    <>
      <PageBanner title="ตะกร้าสินค้า" />
      <Container size="4" px="4" py="5">
        <CartView />
      </Container>
    </>
  );
}
