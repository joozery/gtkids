import type { Metadata } from "next";
import { Suspense } from "react";
import { BasketLoader } from "@/components/cart/basket-loader";

export const metadata: Metadata = { title: "ตะกร้าสินค้า", robots: { index: false } };

export default function BasketPage() {
  return (
    <Suspense>
      <BasketLoader />
    </Suspense>
  );
}
